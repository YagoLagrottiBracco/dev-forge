import { Injectable, Logger } from '@nestjs/common';
import { StateGraph, END, START } from '@langchain/langgraph';
import { MemorySaver } from '@langchain/langgraph';
import { TaskStateAnnotation, TaskState } from './state';
import { ArchitectNode } from './nodes/architect.node';
import { CoderNode } from './nodes/coder.node';
import { QAVisionNode } from './nodes/qa-vision.node';
import { FileSystemTool } from './tools/filesystem.tool';
import { GitTool } from './tools/git.tool';
import { LLMProviderService } from '../config/llm-provider.service';
import { OllamaConfigService } from '../config/ollama.config';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../gateway/events.gateway';
import { AgentConfig, LLMProvider } from '@dev-forge/shared';

const MAX_QA_RETRIES = 3;

/**
 * Core Agent Service: Builds and executes the LangGraph state machine.
 *
 * Flow:
 *   START → architect → human_approval (INTERRUPT)
 *   human_approval [approved] → coder → qa → END
 *   human_approval [rejected] → architect (loop)
 *   qa [failed] → coder (self-healing, max 3 retries)
 */
@Injectable()
export class AgentService {
    private readonly logger = new Logger(AgentService.name);
    private readonly checkpointer = new MemorySaver();

    constructor(
        private readonly architectNode: ArchitectNode,
        private readonly coderNode: CoderNode,
        private readonly qaVisionNode: QAVisionNode,
        private readonly fsTool: FileSystemTool,
        private readonly gitTool: GitTool,
        private readonly llmProvider: LLMProviderService,
        private readonly ollamaConfig: OllamaConfigService,
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
    ) { }

    /**
     * Build the state graph for a given project's agent config.
     */
    private buildGraph(agentConfig: AgentConfig) {
        const architectLLM = this.llmProvider.createChatModel(agentConfig.architect);
        const coderLLM = this.llmProvider.createChatModel(agentConfig.coder);
        const visionLLM = this.llmProvider.createChatModel(agentConfig.visionQA);

        const graph = new StateGraph(TaskStateAnnotation)
            // ─── Nodes ────────────────────────────────────────────
            .addNode('architect', this.architectNode.createNode(architectLLM))
            .addNode('human_approval', async (state: TaskState) => {
                // This node uses interrupt — the graph will pause here
                // and wait for external resume via the approval controller.
                this.logger.log(`[Task ${state.taskId}] Waiting for human approval...`);
                this.gateway.emitApprovalRequired(state.taskId, state.runId, state.spec!);
                return {};
            })
            .addNode('coder', this.coderNode.createNode(coderLLM, this.fsTool, this.gitTool))
            .addNode('qa_vision', this.qaVisionNode.createNode(visionLLM))

            // ─── Edges ────────────────────────────────────────────
            .addEdge(START, 'architect')
            .addEdge('architect', 'human_approval')

            // After human approval: check approval status
            .addConditionalEdges('human_approval', (state: TaskState) => {
                if (state.approvalStatus === true) {
                    return 'coder';
                } else if (state.approvalStatus === false) {
                    return 'architect'; // Rejection loop
                }
                // Still waiting — shouldn't reach here with interrupt
                return 'human_approval';
            })

            .addEdge('coder', 'qa_vision')

            // After QA: pass or retry
            .addConditionalEdges('qa_vision', (state: TaskState) => {
                if (state.qaResult?.passed) {
                    return END;
                }
                if ((state.retryCount || 0) >= MAX_QA_RETRIES) {
                    return END; // Give up after max retries
                }
                return 'coder'; // Self-healing loop
            });

        // Add interrupt before human_approval so the graph pauses
        return graph.compile({
            checkpointer: this.checkpointer,
            interruptBefore: ['human_approval'],
        });
    }

    /**
     * Start an agent run for a task.
     * Returns the thread_id for resuming after approval.
     */
    async startAgentRun(taskId: string): Promise<string> {
        const task = await this.prisma.task.findUniqueOrThrow({
            where: { id: taskId },
            include: { project: { include: { agentConfig: true } } },
        });

        // Determine agent config (per-project or default)
        let agentConfig: AgentConfig;
        if (task.project.agentConfig) {
            const ac = task.project.agentConfig;
            agentConfig = {
                architect: this.ollamaConfig.buildModelConfig(
                    ac.architectProvider as LLMProvider,
                    ac.architectModel,
                    ac.architectTemp,
                    ac.architectMaxTokens,
                ),
                coder: this.ollamaConfig.buildModelConfig(
                    ac.coderProvider as LLMProvider,
                    ac.coderModel,
                    ac.coderTemp,
                    ac.coderMaxTokens,
                ),
                visionQA: this.ollamaConfig.buildModelConfig(
                    ac.visionProvider as LLMProvider,
                    ac.visionModel,
                    ac.visionTemp,
                    ac.visionMaxTokens,
                ),
            };
        } else {
            agentConfig = this.ollamaConfig.getDefaultAgentConfig();
        }

        // Create agent run record
        const agentRun = await this.prisma.agentRun.create({
            data: { taskId },
        });

        // Set branch name
        const branchName = `agent/task-${taskId}`;
        await this.prisma.task.update({
            where: { id: taskId },
            data: { status: 'ARCHITECTING', assignedBranch: branchName },
        });

        // Build and run the graph
        const compiledGraph = this.buildGraph(agentConfig);
        const threadId = `task-${taskId}-run-${agentRun.id}`;

        const initialState: Partial<TaskState> = {
            taskInput: `${task.title}\n\n${task.description}`,
            taskId: task.id,
            projectId: task.projectId,
            projectPath: task.project.pathToLocalRepo,
            taskBranch: branchName,
            runId: agentRun.id,
            messages: [],
            filesModified: [],
        };

        this.logger.log(`Starting agent run ${agentRun.id} for task ${taskId}`);

        // Run graph asynchronously (will pause at human_approval)
        this.executeGraph(compiledGraph, initialState, threadId, agentRun.id).catch(
            (error) => {
                this.logger.error(`Agent run ${agentRun.id} failed: ${error.message}`);
                this.prisma.agentRun.update({
                    where: { id: agentRun.id },
                    data: { status: 'FAILED', finishedAt: new Date() },
                });
            },
        );

        return threadId;
    }

    /**
     * Resume an agent run after human approval/rejection.
     */
    async resumeAfterApproval(
        taskId: string,
        approved: boolean,
        feedback?: string,
    ): Promise<void> {
        const agentRun = await this.prisma.agentRun.findFirst({
            where: { taskId, status: 'WAITING_APPROVAL' },
            orderBy: { startedAt: 'desc' },
        });

        if (!agentRun) {
            throw new Error(`No pending approval found for task ${taskId}`);
        }

        const task = await this.prisma.task.findUniqueOrThrow({
            where: { id: taskId },
            include: { project: { include: { agentConfig: true } } },
        });

        // Update spec approval status
        if (approved) {
            await this.prisma.spec.update({
                where: { taskId },
                data: { approved: true },
            });
        } else {
            await this.prisma.spec.update({
                where: { taskId },
                data: { rejectionFeedback: feedback },
            });
        }

        // Get agent config and rebuild graph
        const agentConfig = this.ollamaConfig.getDefaultAgentConfig();
        const compiledGraph = this.buildGraph(agentConfig);
        const threadId = `task-${taskId}-run-${agentRun.id}`;

        // Resume with updated state
        const updateState: Partial<TaskState> = {
            approvalStatus: approved,
            rejectionFeedback: feedback || '',
        };

        await this.prisma.agentRun.update({
            where: { id: agentRun.id },
            data: { status: 'RUNNING' },
        });

        this.executeGraph(compiledGraph, updateState, threadId, agentRun.id).catch(
            (error) => {
                this.logger.error(`Resume failed for run ${agentRun.id}: ${error.message}`);
            },
        );
    }

    /**
     * Execute the compiled graph with state updates.
     */
    private async executeGraph(
        graph: any,
        state: Partial<TaskState>,
        threadId: string,
        runId: string,
    ): Promise<void> {
        try {
            const config = { configurable: { thread_id: threadId } };

            for await (const event of await graph.stream(state, config)) {
                // Log each node execution
                for (const [nodeName, nodeOutput] of Object.entries(event)) {
                    this.logger.log(`[${threadId}] Node "${nodeName}" completed`);

                    // Update agent run progress
                    await this.prisma.agentRun.update({
                        where: { id: runId },
                        data: {
                            currentNode: nodeName,
                            stepsCompleted: { increment: 1 },
                        },
                    });
                }
            }

            // Check if the graph is paused (waiting for approval)
            const graphState = await graph.getState(config);
            if (graphState.next && graphState.next.includes('human_approval')) {
                await this.prisma.agentRun.update({
                    where: { id: runId },
                    data: { status: 'WAITING_APPROVAL' },
                });
                return;
            }

            // Graph completed
            await this.prisma.agentRun.update({
                where: { id: runId },
                data: { status: 'COMPLETED', finishedAt: new Date() },
            });

            await this.prisma.task.update({
                where: { id: graphState.values.taskId },
                data: { status: 'DONE' },
            });

            this.gateway.emitTaskCompleted(graphState.values.taskId, runId, true);
        } catch (error) {
            this.logger.error(`Graph execution error: ${error}`);
            await this.prisma.agentRun.update({
                where: { id: runId },
                data: { status: 'FAILED', finishedAt: new Date() },
            });
            throw error;
        }
    }
}
