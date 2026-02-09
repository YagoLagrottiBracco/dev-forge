import { Injectable, Logger } from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { DynamicStructuredTool } from '@langchain/core/tools';
import { TaskState } from '../state';
import { FileSystemTool } from '../tools/filesystem.tool';
import { GitTool } from '../tools/git.tool';
import { EventsGateway } from '../../gateway/events.gateway';
import { PrismaService } from '../../prisma/prisma.service';

const MAX_SELF_HEAL_RETRIES = 3;

const CODER_SYSTEM_PROMPT = `You are an expert Software Developer. You have access to the following tools to implement code:

1. readFile(path) - Read a file from the project
2. writeFile(path, content) - Write/create a file in the project
3. listDirectory(path) - List files in a directory
4. execCommand(command) - Execute a shell command (e.g., npm test, npm run build)

Rules:
1. Implement ALL files listed in the spec's filesToCreate.
2. Write production-quality code with proper error handling.
3. After writing all files, run tests if a test framework is configured.
4. If tests fail, fix the code and re-run tests.
5. Always use relative paths from the project root.
6. Do NOT modify files outside the project directory.`;

/**
 * Coder Node: Uses Qwen2.5-Coder to implement files from the approved spec.
 * Has real filesystem access (sandboxed) and can run commands.
 */
@Injectable()
export class CoderNode {
    private readonly logger = new Logger(CoderNode.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
    ) { }

    createNode(llm: BaseChatModel, fsTool: FileSystemTool, gitTool: GitTool) {
        return async (state: TaskState): Promise<Partial<TaskState>> => {
            this.log(state, 'Starting code implementation...');

            // Update task status
            await this.prisma.task.update({
                where: { id: state.taskId },
                data: { status: 'CODING' },
            });

            // Ensure we're on the correct branch
            try {
                await gitTool.checkoutBranch(state.projectPath, state.taskBranch);
                this.log(state, `Checked out branch: ${state.taskBranch}`);
            } catch {
                await gitTool.createBranch(state.projectPath, state.taskBranch);
                this.log(state, `Created and checked out branch: ${state.taskBranch}`);
            }

            const errorContext = state.currentError
                ? `\n\nPREVIOUS ATTEMPT FAILED with error:\n${state.currentError}\n\nPlease fix the issues and try again.`
                : '';

            const spec = state.spec!;
            const filesDescription = spec.filesToCreate
                .map((f) => `- ${f.path}: ${f.description} (${f.language})`)
                .join('\n');

            // Create LangChain tools for the LLM
            const tools = this.createTools(fsTool, state);

            // Bind tools to the model
            const modelWithTools = llm.bindTools(tools);

            const messages = [
                new SystemMessage(CODER_SYSTEM_PROMPT),
                new HumanMessage(
                    `Implement the following files for the task: "${state.taskInput}"

Technical Requirements:
${JSON.stringify(spec.technicalRequirements, null, 2)}

Files to create:
${filesDescription}

Mermaid Architecture:
\`\`\`mermaid
${spec.mermaidGraph}
\`\`\`
${errorContext}

Start implementing now. Use the tools to write each file.`,
                ),
            ];

            const filesModified: string[] = [];

            try {
                // Agent loop: let the LLM call tools iteratively
                let response = await modelWithTools.invoke(messages);
                messages.push(response);

                let iterations = 0;
                const maxIterations = 50; // Safety limit

                while (response.tool_calls && response.tool_calls.length > 0 && iterations < maxIterations) {
                    iterations++;

                    for (const toolCall of response.tool_calls) {
                        this.log(state, `Calling tool: ${toolCall.name}(${JSON.stringify(toolCall.args).substring(0, 100)}...)`);

                        const tool = tools.find((t) => t.name === toolCall.name);
                        if (!tool) {
                            this.log(state, `Unknown tool: ${toolCall.name}`, 'warn');
                            continue;
                        }

                        try {
                            const result = await tool.invoke(toolCall.args);
                            if (toolCall.name === 'writeFile') {
                                filesModified.push(toolCall.args.path);
                            }
                            messages.push(new HumanMessage(`Tool ${toolCall.name} result: ${result}`));
                        } catch (error) {
                            const errMsg = error instanceof Error ? error.message : String(error);
                            messages.push(new HumanMessage(`Tool ${toolCall.name} error: ${errMsg}`));
                            this.log(state, `Tool error: ${errMsg}`, 'error');
                        }
                    }

                    response = await modelWithTools.invoke(messages);
                    messages.push(response);
                }

                // Commit changes
                if (filesModified.length > 0) {
                    await gitTool.commitAll(
                        state.projectPath,
                        `feat(agent): implement task ${state.taskId} - ${state.taskInput.substring(0, 50)}`,
                    );
                    this.log(state, `Committed ${filesModified.length} files to branch ${state.taskBranch}`);
                }

                this.log(state, `Implementation complete. ${filesModified.length} files modified.`);

                return {
                    messages: [response],
                    filesModified,
                    currentError: '',
                    retryCount: 0,
                };
            } catch (error) {
                const errMsg = error instanceof Error ? error.message : String(error);
                this.log(state, `Coding failed: ${errMsg}`, 'error');

                return {
                    currentError: errMsg,
                    filesModified,
                    retryCount: (state.retryCount || 0) + 1,
                };
            }
        };
    }

    private createTools(fsTool: FileSystemTool, state: TaskState): DynamicStructuredTool[] {
        return [
            new DynamicStructuredTool({
                name: 'readFile',
                description: 'Read the contents of a file in the project',
                schema: {
                    type: 'object' as const,
                    properties: {
                        path: { type: 'string', description: 'Relative path to the file' },
                    },
                    required: ['path'],
                } as any,
                func: async ({ path }: { path: string }) => {
                    return fsTool.readFile(state.projectPath, path);
                },
            }),
            new DynamicStructuredTool({
                name: 'writeFile',
                description: 'Write content to a file in the project (creates directories as needed)',
                schema: {
                    type: 'object' as const,
                    properties: {
                        path: { type: 'string', description: 'Relative path to the file' },
                        content: { type: 'string', description: 'File content to write' },
                    },
                    required: ['path', 'content'],
                } as any,
                func: async ({ path, content }: { path: string; content: string }) => {
                    return fsTool.writeFile(state.projectPath, path, content);
                },
            }),
            new DynamicStructuredTool({
                name: 'listDirectory',
                description: 'List files and directories in a project path',
                schema: {
                    type: 'object' as const,
                    properties: {
                        path: { type: 'string', description: 'Relative path to the directory (use "." for root)' },
                    },
                    required: ['path'],
                } as any,
                func: async ({ path }: { path: string }) => {
                    return fsTool.listDirectory(state.projectPath, path);
                },
            }),
            new DynamicStructuredTool({
                name: 'execCommand',
                description: 'Execute a shell command in the project directory (e.g., npm test, npm run build)',
                schema: {
                    type: 'object' as const,
                    properties: {
                        command: { type: 'string', description: 'Shell command to execute' },
                    },
                    required: ['command'],
                } as any,
                func: async ({ command }: { command: string }) => {
                    return fsTool.execCommand(state.projectPath, command);
                },
            }),
        ];
    }

    private log(state: TaskState, message: string, level: 'info' | 'warn' | 'error' = 'info') {
        this.logger[level](`[Task ${state.taskId}] ${message}`);
        this.gateway.emitAgentLog(state.taskId, state.runId, {
            timestamp: new Date().toISOString(),
            node: 'coder',
            level,
            message,
        });
    }
}
