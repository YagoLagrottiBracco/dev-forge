import { Injectable, Logger } from '@nestjs/common';
import { TaskState } from './state';
import { ArchitectNode } from './nodes/architect.node';
import { CoderNode } from './nodes/coder.node';
import { QAVisionNode } from './nodes/qa-vision.node';
import { SecurityNode } from './nodes/security.node';
import { FileSystemTool } from './tools/filesystem.tool';
import { GitTool } from './tools/git.tool';
import { CommandTool } from './tools/command.tool';
import { CodebaseSearchTool } from './tools/codebase-search.tool';
import { PrismaService } from '../prisma/prisma.service';
import { EventsGateway } from '../gateway/events.gateway';
import { AgentConfig as SharedAgentConfig, LLMProvider } from '@dev-forge/shared';
import { AgentConfig as PrismaAgentConfig } from '@prisma/client';

import * as os from 'os';

const MAX_QA_RETRIES = 3;

export interface SystemHealth {
    cpuUsage: number;
    memoryUsage: {
        total: number;
        free: number;
        used: number;
    };
    uptime: number;
    platform: string;
    activeAgents: number;
}

export interface AgentStats {
    totalRuns: number;
    completedRuns: number;
    failedRuns: number;
    successRate: number;
    averageDuration: number; // in seconds
}

/**
 * Core Agent Service — Simplified linear flow for testing.
 *
 * Flow:
 *   startAgentRun: architect → (save spec, set status APPROVAL)
 *   resumeAfterApproval: coder → qa → DONE
 *
 * Uses direct function calls instead of LangGraph stateMachine + MemorySaver
 * to avoid issues with in-memory state being lost on hot-reload.
 */
import { NotificationService } from '../notification/notification.service';
import { PaymentService } from '../payment/payment.service';

@Injectable()
export class AgentService {
    private readonly logger = new Logger(AgentService.name);

    constructor(
        private readonly architectNode: ArchitectNode,
        private readonly coderNode: CoderNode,
        private readonly qaVisionNode: QAVisionNode,
        private readonly securityNode: SecurityNode,
        private readonly fsTool: FileSystemTool,
        private readonly gitTool: GitTool,
        private readonly commandTool: CommandTool,
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
        private readonly codebaseSearchTool: CodebaseSearchTool,
        private readonly notifications: NotificationService,
        private readonly paymentService: PaymentService,
    ) { }

    /**
     * Phase 1: Start agent run — runs the architect to generate a spec.
     * After spec is generated, task moves to APPROVAL and waits for human input.
     */
    async startAgentRun(taskId: string): Promise<string> {
        const task = await this.prisma.task.findUniqueOrThrow({
            where: { id: taskId },
            include: { project: { include: { agentConfig: true } } },
        });

        // Check credits
        const hasCredits = await this.paymentService.checkCredits();
        if (!hasCredits) {
            throw new Error('Insufficient credits. Please upgrade your plan.');
        }
        await this.paymentService.deductCredit();

        // Create agent run record
        const agentRun = await this.prisma.agentRun.create({
            data: { taskId },
        });

        // Set branch name and status
        const branchName = `agent/task-${taskId}`;
        const updatedTask = await this.prisma.task.update({
            where: { id: taskId },
            data: { status: 'ARCHITECTING', assignedBranch: branchName },
        });
        this.gateway.emitTaskUpdated(updatedTask.projectId, updatedTask);

        this.logger.log(`Starting agent run ${agentRun.id} for task ${taskId}`);

        // Run architect phase asynchronously
        this.runArchitectPhase(task, agentRun.id, branchName).catch(
            (error) => {
                this.logger.error(`Architect phase failed for run ${agentRun.id}: ${error.message}`);
                this.prisma.agentRun.update({
                    where: { id: agentRun.id },
                    data: { status: 'FAILED', finishedAt: new Date() },
                }).catch(() => { });
            },
        );

        return `task-${taskId}-run-${agentRun.id}`;
    }

    /**
     * Phase 2: Resume after human approval — runs coder + QA.
     */
    async resumeAfterApproval(
        taskId: string,
        approved: boolean,
        feedback?: string,
        specificFeedback?: Record<string, string>,
        specUpdates?: any,
    ): Promise<void> {

        const agentRun = await this.prisma.agentRun.findFirst({
            where: { taskId },
            orderBy: { startedAt: 'desc' },
        });

        if (!agentRun) {
            throw new Error(`No agent run found for task ${taskId}`);
        }

        const task = await this.prisma.task.findUniqueOrThrow({
            where: { id: taskId },
            include: { project: { include: { agentConfig: true } } },
        });

        // If resuming from Code Review Phase
        if (agentRun.status === 'WAITING_CODE_REVIEW') {
            await this.resumeCodeReview(agentRun, task, approved, feedback);
            return;
        }

        // Update spec approval status & apply any updates (e.g. selected stack)
        try {
            if (specUpdates) {
                await this.prisma.spec.update({
                    where: { taskId },
                    data: specUpdates,
                });
            }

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
        } catch (e) {
            this.logger.warn(`Could not update spec for task ${taskId}: ${e}`);
        }

        if (!approved) {
            // Rejected — re-run architect with feedback
            const updatedTask = await this.prisma.task.update({
                where: { id: taskId },
                data: { status: 'ARCHITECTING' },
            });
            this.gateway.emitTaskUpdated(updatedTask.projectId, updatedTask);

            await this.prisma.agentRun.update({
                where: { id: agentRun.id },
                data: { status: 'RUNNING' },
            });

            this.runArchitectPhase(task, agentRun.id, task.assignedBranch || `agent/task-${taskId}`, feedback).catch(
                (error) => {
                    this.logger.error(`Re-architect failed for run ${agentRun.id}: ${error.message}`);
                },
            );
            return;
        }

        // Approved — run coder + QA phases
        const updatedTask = await this.prisma.task.update({
            where: { id: taskId },
            data: { status: 'CODING' },
        });
        this.gateway.emitTaskUpdated(updatedTask.projectId, updatedTask);

        await this.prisma.agentRun.update({
            where: { id: agentRun.id },
            data: { status: 'RUNNING' },
        });

        const spec = await this.prisma.spec.findUnique({ where: { taskId } });
        const subTasks = spec?.subTasks as any[];

        try {
            if (subTasks && Array.isArray(subTasks) && subTasks.length > 0) {
                this.logger.log(`[Run ${agentRun.id}] Starting Parallel Execution with ${subTasks.length} agents.`);

                await Promise.all(subTasks.map(subTask =>
                    this.runAgentThread(task, agentRun.id, {
                        role: subTask.role,
                        files: subTask.files,
                        subTaskId: subTask.id,
                        specificFeedback
                    })
                ));
            } else {
                this.logger.log(`[Run ${agentRun.id}] Starting Single Agent Execution.`);
                await this.runAgentThread(task, agentRun.id, { specificFeedback });
            }

            // ─── Complete ───────────────────────────────────
            await this.prisma.agentRun.update({
                where: { id: agentRun.id },
                data: { status: 'COMPLETED', finishedAt: new Date() },
            });

            const finishedTask = await this.prisma.task.update({
                where: { id: task.id },
                data: { status: 'DONE' },
            });
            this.gateway.emitTaskUpdated(finishedTask.projectId, finishedTask);
            this.gateway.emitTaskCompleted(task.id, agentRun.id, true);

            this.logger.log(`[Run ${agentRun.id}] Agent run completed successfully.`);

        } catch (error) {
            this.logger.error(`Coder/QA phase failed for run ${agentRun.id}: ${error instanceof Error ? error.message : String(error)}`);
            this.prisma.agentRun.update({
                where: { id: agentRun.id },
                data: { status: 'FAILED', finishedAt: new Date() },
            }).catch(() => { });
        }
    }

    /**
     * Phase 2.5: Resume after Human Code Review — runs commit + QA, or reverts to coder.
     */
    private async resumeCodeReview(
        agentRun: any,
        task: any,
        approved: boolean,
        feedback?: string
    ) {
        if (!approved) {
            this.logger.log(`[Run ${agentRun.id}] Code Review rejected with feedback. Returning to coder phase...`);

            // Revert task back to CODING
            const updatedTask = await this.prisma.task.update({
                where: { id: task.id },
                data: { status: 'CODING' },
            });
            this.gateway.emitTaskUpdated(updatedTask.projectId, updatedTask);

            await this.prisma.agentRun.update({
                where: { id: agentRun.id },
                data: { status: 'RUNNING', reviewDiff: null }, // Clear the diff
            });

            // Re-run the thread specifically injecting this specific Feedback to coder
            await this.runAgentThread(task, agentRun.id, {
                specificFeedback: { 'Code Review Feedback': feedback || 'User requested changes to the code but provided no details.' }
            });
            return;
        }

        // Approved
        this.logger.log(`[Run ${agentRun.id}] Code Review approved! Committing changes...`);

        // Let's commit the current working directory since it was paused
        await this.gitTool.commitAll(task.project.pathToLocalRepo, `Agent feat: ${task.title} (Approved)`);

        await this.prisma.agentRun.update({
            where: { id: agentRun.id },
            data: { status: 'RUNNING', reviewDiff: null },
        });

        // We need to recreate state and skip coder, going straight to QA
        const coderFn = this.coderNode.createNode(this.fsTool, this.gitTool);
        const qaFn = this.qaVisionNode.createNode(this.commandTool, this.fsTool);

        const state: TaskState = {
            taskInput: `${task.title}\n\n${task.description || ''}`,
            taskId: task.id,
            projectId: task.projectId,
            projectPath: task.project.pathToLocalRepo,
            taskBranch: task.assignedBranch || `agent/task-${task.id}`,
            runId: agentRun.id,
            messages: [],
            filesModified: [], // Not perfectly accurate but sufficient for QA
            spec: null as any,
            approvalStatus: true,
            rejectionFeedback: '',
            currentError: '',
            retryCount: 0,
            qaResult: null,
            securityCheckResult: null,
        };

        // Transition directly into QA Phase
        await this.runQaPhase(state, agentRun.id, task, coderFn, qaFn);
    }

    /**
     * Run the architect phase: generate spec, save to DB, pause for approval.
     */
    private async runArchitectPhase(
        task: any,
        runId: string,
        branchName: string,
        rejectionFeedback?: string,
    ): Promise<void> {
        const architectFn = this.architectNode.createNode(this.codebaseSearchTool);

        const state: TaskState = {
            taskInput: `${task.title}\n\n${task.description || ''}`,
            taskId: task.id,
            projectId: task.projectId,
            projectPath: task.project.pathToLocalRepo,
            taskBranch: branchName,
            runId,
            messages: [],
            filesModified: [],
            spec: null,
            approvalStatus: null,
            rejectionFeedback: rejectionFeedback || '',
            currentError: '',
            retryCount: 0,
            qaResult: null,
        };

        this.logger.log(`[Run ${runId}] Starting architect phase...`);

        await this.prisma.agentRun.update({
            where: { id: runId },
            data: { currentNode: 'architect', status: 'RUNNING' },
        });

        const result = await architectFn(state);

        if (result.spec) {
            this.logger.log(`[Run ${runId}] Architect generated spec with ${result.spec.filesToCreate?.length || 0} files.`);

            // Update task status to APPROVAL and emit to project room for Kanban
            const approvalTask = await this.prisma.task.findUnique({ where: { id: task.id } });
            if (approvalTask) {
                this.gateway.emitTaskUpdated(approvalTask.projectId, approvalTask);
            }

            // Emit approval required event (task-specific room)
            this.gateway.emitApprovalRequired(task.id, runId, result.spec);

            await this.prisma.agentRun.update({
                where: { id: runId },
                data: {
                    currentNode: 'human_approval',
                    status: 'WAITING_APPROVAL',
                    stepsCompleted: { increment: 1 },
                },
            });
        } else {
            this.logger.error(`[Run ${runId}] Architect failed to generate spec.`);
            await this.prisma.agentRun.update({
                where: { id: runId },
                data: { status: 'FAILED', finishedAt: new Date() },
            });
        }
    }

    /**
     * Run a single agent thread (Coder + QA).
     * Supports parallel execution by scoping files and roles.
     */
    private async runAgentThread(
        task: any,
        runId: string,
        context: {
            role?: string;
            files?: string[];
            subTaskId?: string;
            specificFeedback?: Record<string, string>;
        } = {},
    ): Promise<void> {
        const { role, files, subTaskId, specificFeedback } = context;
        const threadPrefix = subTaskId ? `[${role || subTaskId}]` : `[Main]`;

        // Load the spec from DB
        const spec = await this.prisma.spec.findUnique({ where: { taskId: task.id } });
        if (!spec) {
            throw new Error(`No spec found for task ${task.id}`);
        }

        // Filter files if a subset is provided (Critical for parallel agents)
        const filesToCreate = (spec.filesToCreate as any[]).filter(f =>
            !files || files.includes(f.path)
        );

        if (filesToCreate.length === 0 && files) {
            this.logger.warn(`${threadPrefix} No files assigned to this thread.`);
            return;
        }

        const coderFn = this.coderNode.createNode(this.fsTool, this.gitTool, role);
        const qaFn = this.qaVisionNode.createNode(this.commandTool, this.fsTool);

        const branchName = task.assignedBranch || `agent/task-${task.id}`;

        let state: TaskState = {
            taskInput: `${task.title}\n\n${task.description || ''}`,
            taskId: task.id,
            projectId: task.projectId,
            projectPath: task.project.pathToLocalRepo,
            taskBranch: branchName,
            runId,
            messages: [],
            filesModified: [],
            spec: {
                mermaidGraph: spec.mermaidGraph,
                technicalRequirements: spec.technicalRequirements as any,
                filesToCreate: filesToCreate, // Only see assigned files
                subTasks: (spec as any).subTasks,
            },
            approvalStatus: true,
            rejectionFeedback: '',
            currentError: '',
            retryCount: 0,
            qaResult: null,
            specificFeedback: specificFeedback || {},
            feedbackType: specificFeedback && Object.keys(specificFeedback).length > 0 ? 'specific' : 'general',
            securityCheckResult: null,
        };

        // ─── QA Phase 1: Test Generation (Red) ──────────
        this.logger.log(`${threadPrefix} Starting QA TDD Test Generation...`);

        // Update status to QA_GEN via Prisma (Task update handled in Node)
        await this.prisma.agentRun.update({
            where: { id: runId },
            data: { currentNode: 'qa_generation', stepsCompleted: { increment: 1 } },
        });

        // Generate tests
        const testGenResult = await qaFn(state);
        state = { ...state, ...testGenResult };

        if (!state.qaResult?.passed && state.qaResult?.feedback.includes("Error")) {
            this.logger.error(`[Run ${runId}] Test generation failed: ${state.qaResult.feedback}`);
            // Proceed anyway? Or fail? For now, let's log and proceed, coder might try without tests
            // but ideally we should probably fail or retry.
        }

        this.logger.log(`[Run ${runId}] Tests generated: ${state.filesModified.filter(f => f.includes('spec') || f.includes('test')).join(', ')}`);

        // ─── Coder Phase ────────────────────────────────
        this.logger.log(`[Run ${runId}] Starting coder phase...`);

        // Emit CODING status to project room for Kanban real-time update
        const codingTask = await this.prisma.task.findUnique({ where: { id: task.id } });
        if (codingTask) {
            this.gateway.emitTaskUpdated(codingTask.projectId, codingTask);
        }

        await this.prisma.agentRun.update({
            where: { id: runId },
            data: { currentNode: 'coder', stepsCompleted: { increment: 1 } },
        });

        let coderResult = await coderFn(state);
        state = { ...state, ...coderResult };

        // ─── Code Review Phase (Human-in-the-Loop) ──────
        const diff = await this.gitTool.getDiff(state.projectPath);
        if (diff.trim()) {
            this.logger.log(`[Run ${runId}] Halting for Code Review. Waiting for human approval...`);

            await this.prisma.agentRun.update({
                where: { id: runId },
                data: {
                    status: 'WAITING_CODE_REVIEW',
                    reviewDiff: diff,
                }
            });

            const reviewTask = await this.prisma.task.update({
                where: { id: task.id },
                data: { status: 'CODE_REVIEW' }
            });

            this.gateway.emitTaskUpdated(reviewTask.projectId, reviewTask);
            this.notifications.send({
                title: `Code Review Required: ${task.title}`,
                message: `The agent finished coding. Please review the changes before QA.`,
                type: 'info',
                metadata: { taskId: task.id, runId }
            });

            // Halt execution here until user approves
            return;
        }

        await this.runQaPhase(state, runId, task, coderFn, qaFn);
    }

    /**
     * Reusable QA Verification Phase (Green/Refactor)
     */
    private async runQaPhase(
        initialState: TaskState,
        runId: string,
        task: any,
        coderFn: any,
        qaFn: any
    ) {
        let state = { ...initialState };

        for (let attempt = 0; attempt < MAX_QA_RETRIES; attempt++) {
            this.logger.log(`[Run ${runId}] Starting Security & QA Verification phase (attempt ${attempt + 1})...`);

            await this.prisma.agentRun.update({
                where: { id: runId },
                data: { currentNode: 'qa_verification', stepsCompleted: { increment: 1 } },
            });

            // 1. Run Security Check
            const securityFn = this.securityNode.createNode(this.commandTool, this.fsTool);
            const securityResult = await securityFn(state);
            state = { ...state, ...securityResult };

            if (!state.securityCheckResult?.passed) {
                this.logger.warn(`[Run ${runId}] Security check failed: ${state.securityCheckResult?.issues.join(', ')}`);
                state.currentError = `Security Issues:\n${state.securityCheckResult?.issues.join('\n')}\n\n` + state.currentError;
            }

            // 2. Run QA
            const qaResult = await qaFn(state);
            state = { ...state, ...qaResult };

            // Emit QA status
            const qaTask = await this.prisma.task.findUnique({ where: { id: task.id } });
            if (qaTask) {
                this.gateway.emitTaskUpdated(qaTask.projectId, qaTask);
            }

            const securityPassed = state.securityCheckResult?.passed ?? true;
            if (state.qaResult?.passed && securityPassed) {
                this.logger.log(`[Run ${runId}] QA and Security passed! ✅`);
                break;
            }

            if (attempt < MAX_QA_RETRIES - 1) {
                this.logger.log(`[Run ${runId}] QA/Security failed, retrying coder...`);
                await this.prisma.agentRun.update({
                    where: { id: runId },
                    data: { currentNode: 'coder', stepsCompleted: { increment: 1 } },
                });

                const qaFeedback = state.qaResult?.feedback || '';
                const secFeedback = state.securityCheckResult?.passed ? '' : `Security Issues:\n${state.securityCheckResult?.issues.join('\n')}`;

                state.currentError = (secFeedback + '\n\n' + qaFeedback).trim() || 'Verification failed';

                let coderResult = await coderFn(state);
                state = { ...state, ...coderResult };
            }
        }

        // Complete the run
        await this.prisma.agentRun.update({
            where: { id: runId },
            data: { status: 'COMPLETED', finishedAt: new Date() },
        });

        const finishedTask = await this.prisma.task.update({
            where: { id: task.id },
            data: { status: 'DONE' },
        });
        this.gateway.emitTaskUpdated(finishedTask.projectId, finishedTask);
        this.gateway.emitTaskCompleted(task.id, runId, true);

        this.notifications.send({
            title: `Agent Run Completed: ${task.title}`,
            message: `The agent successfully completed the task.`,
            type: 'success',
            metadata: {
                taskId: task.id,
                runId: runId,
                files: state.filesModified?.length || 0,
            }
        });

        this.logger.log(`[Run ${runId}] Agent run completed! Files modified: ${state.filesModified?.join(', ')}`);
    }

    /**
     * Dashboard: Get all currently active agent runs.
     */
    async getActiveRuns() {
        return this.prisma.agentRun.findMany({
            where: {
                status: {
                    in: ['RUNNING', 'WAITING_APPROVAL']
                }
            },
            include: {
                task: {
                    include: {
                        project: true
                    }
                }
            },
            orderBy: {
                startedAt: 'desc'
            }
        });
    }

    /**
     * Dashboard: Stop a specific agent run.
     */
    async stopAgentRun(runId: string): Promise<void> {
        const run = await this.prisma.agentRun.findUnique({ where: { id: runId } });
        if (!run) throw new Error('Agent run not found');

        // Force status to failed/stopped
        await this.prisma.agentRun.update({
            where: { id: runId },
            data: {
                status: 'FAILED',
                finishedAt: new Date(),
                logs: {
                    push: {
                        timestamp: new Date(),
                        level: 'warn',
                        message: 'Agent run stopped manually by user.'
                    }
                }
            }
        });

        // Also update task status if it was active
        await this.prisma.task.update({
            where: { id: run.taskId },
            data: { status: 'FAILED' }
        });

        this.gateway.emitTaskUpdated(run.taskId, { status: 'FAILED', id: run.taskId } as any); // Partial update emit

        this.notifications.send({
            title: `Agent Run Stopped`,
            message: `User manually stopped the agent run for task associated with run ${runId}.`,
            type: 'warning',
            metadata: { runId }
        });

        this.logger.warn(`Agent run ${runId} stopped by user.`);
    }

    /**
     * Dashboard: Get real system health metrics.
     */
    async getSystemHealth(): Promise<SystemHealth> {
        const totalMem = os.totalmem();
        const freeMem = os.freemem();

        // Calculate CPU usage (simplified average of all cores)
        // This is a snapshot. On Windows, loadavg() returns [0, 0, 0], so we provide a fallback.
        let loadAvg = os.loadavg()[0];

        if (os.platform() === 'win32' && loadAvg === 0) {
            const cpus = os.cpus();
            let idle = 0;
            let total = 0;
            cpus.forEach(cpu => {
                for (const type in cpu.times) {
                    total += cpu.times[type as keyof typeof cpu.times];
                }
                idle += cpu.times.idle;
            });
            const cpuPercent = total > 0 ? ((total - idle) / total) : 0;
            loadAvg = cpuPercent * cpus.length; // Simulate loadavg using active core ratio
        }

        const activeAgentsCount = await this.prisma.agentRun.count({
            where: { status: 'RUNNING' }
        });

        return {
            cpuUsage: loadAvg, // Using load average as proxy for "usage"
            memoryUsage: {
                total: totalMem,
                free: freeMem,
                used: totalMem - freeMem
            },
            uptime: os.uptime(),
            platform: `${os.platform()} ${os.release()}`,
            activeAgents: activeAgentsCount
        };
    }

    /**
     * Dashboard: Get aggregated stats.
     */
    async getAgentStats(): Promise<AgentStats> {
        const totalRuns = await this.prisma.agentRun.count();
        const completedRuns = await this.prisma.agentRun.count({ where: { status: 'COMPLETED' } });
        const failedRuns = await this.prisma.agentRun.count({ where: { status: 'FAILED' } });

        const runs = await this.prisma.agentRun.findMany({
            where: {
                status: { in: ['COMPLETED', 'FAILED'] },
                finishedAt: { not: null }
            },
            select: { startedAt: true, finishedAt: true }
        });

        let totalDuration = 0;
        runs.forEach(r => {
            if (r.finishedAt) {
                totalDuration += (r.finishedAt.getTime() - r.startedAt.getTime());
            }
        });

        return {
            totalRuns,
            completedRuns,
            failedRuns,
            successRate: totalRuns > 0 ? (completedRuns / totalRuns) * 100 : 0,
            averageDuration: runs.length > 0 ? (totalDuration / runs.length) / 1000 : 0
        };
    }

    /**
     * Dashboard: Update Agent Config for a project.
     */
    async updateAgentConfig(projectId: string, config: Partial<PrismaAgentConfig>): Promise<PrismaAgentConfig> {
        return this.prisma.agentConfig.upsert({
            where: { projectId },
            create: {
                projectId,
                ...config
            } as any, // Cast due to strict typing of specific fields vs partial
            update: config
        });
    }
}
