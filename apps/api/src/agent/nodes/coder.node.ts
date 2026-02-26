import { Injectable, Logger } from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { TaskState } from '../state';
import { FileSystemTool } from '../tools/filesystem.tool';
import { GitTool } from '../tools/git.tool';
import { EventsGateway } from '../../gateway/events.gateway';
import { PrismaService } from '../../prisma/prisma.service';
import { AnthropicProvider } from '../providers/anthropic.provider';

/**
 * Coder Node: Implements files from the approved spec using prompt-based generation.
 * 
 * Instead of relying on tool calling (which small models like Llama 3.2 3B don't support),
 * we ask the LLM to generate each file's content ONE AT A TIME and then write it directly
 * using the FileSystemTool.
 */
@Injectable()
export class CoderNode {
    private readonly logger = new Logger(CoderNode.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
        private readonly anthropicProvider: AnthropicProvider,
    ) { }

    createNode(fsTool: FileSystemTool, gitTool: GitTool, role: string = 'Full Stack Developer') {
        return async (state: TaskState): Promise<Partial<TaskState>> => {
            this.log(state, `Starting code implementation as ${role}...`);

            // Update task status
            const updatedTask = await this.prisma.task.update({
                where: { id: state.taskId },
                data: { status: 'CODING' },
            });
            this.gateway.emitTaskUpdated(state.projectId, updatedTask);

            const llm = await this.anthropicProvider.getChatModel(state.ownerId, 0, [
                {
                    handleLLMNewToken: (token: string) => {
                        this.gateway.emitAgentThought(state.taskId, 'coder', token);
                    },
                },
            ]);

            // Ensure we're on the correct branch
            try {
                await gitTool.checkoutBranch(state.projectPath, state.taskBranch);
                this.log(state, `Checked out branch: ${state.taskBranch}`);
            } catch {
                await gitTool.createBranch(state.projectPath, state.taskBranch);
                this.log(state, `Created and checked out branch: ${state.taskBranch}`);
            }

            const spec = state.spec;
            if (!spec) throw new Error('No spec available for coding.');

            // Determine if this is a Granular Review (Partial Regeneration)
            const specificFeedback = state.specificFeedback || {};
            const filesToProcess = (Object.keys(specificFeedback).length > 0)
                ? spec.filesToCreate.filter(f => specificFeedback[f.path])
                : spec.filesToCreate;

            if (Object.keys(specificFeedback).length > 0) {
                this.log(state, `Granular Review: Regenerating ${filesToProcess.length} files based on feedback.`);
            } else {
                this.log(state, `Implementing ${filesToProcess.length} files...`);
            }

            const filesModified: string[] = [];

            // Execute in parallel (limit concurrency in production, but okay for MVP)
            await Promise.all(
                filesToProcess.map(async (filePlan) => {
                    this.log(state, `Generating file: ${filePlan.path} (${filePlan.language})...`);

                    try {
                        const fileFeedback = specificFeedback[filePlan.path]
                            ? `\n\nFEEDBACK FOR THIS FILE: "${specificFeedback[filePlan.path]}"\nRefactor the code to address this feedback.`
                            : '';

                        const retryContext = state.currentError && !fileFeedback
                            ? `\n\nPREVIOUS ERROR: ${state.currentError}\nFix this error.`
                            : '';

                        const allFiles = spec.filesToCreate
                            .map((f) => `- ${f.path}: ${f.description} (${f.language})`)
                            .join('\n');

                        const systemPrompt = `You are an expert ${role}. Generate the COMPLETE content of a single file.

CRITICAL RULES:
1. Output ONLY the file content, nothing else.
2. Do NOT wrap the output in markdown code blocks.
3. Do NOT include explanations, comments about what you're doing, or any text before/after the code.
4. The output will be saved directly as the file, so it must be valid ${filePlan.language} code.
5. Write production-quality code with proper imports, error handling, and types.`;

                        const userPrompt = `Generate the file: ${filePlan.path}
Description: ${filePlan.description}
Language: ${filePlan.language}

This file is part of a larger task: "${state.taskInput}"

All files in this project:
${allFiles}

Technical Requirements:
${JSON.stringify(spec.technicalRequirements, null, 2)}
${fileFeedback || retryContext}

Output ONLY the raw file content:`;

                        const response = await (llm as any).invoke([
                            new SystemMessage(systemPrompt),
                            new HumanMessage(userPrompt),
                        ]);

                        if (response.usage_metadata) {
                            await this.anthropicProvider.calculateAndSaveUsage(
                                state.taskId,
                                response.usage_metadata,
                                'claude-3-haiku-20240307' // Update this if coder model is dynamic
                            );
                        }

                        let content = '';
                        if (typeof response.content === 'string') {
                            content = response.content;
                        } else if (Array.isArray(response.content)) {
                            content = response.content.map((b: any) => b.type === 'text' ? b.text : '').join('\n');
                        } else {
                            content = JSON.stringify(response.content);
                        }

                        // Strip markdown code blocks if the model wrapped the output
                        content = this.stripCodeBlocks(content, filePlan.language);

                        if (content.trim()) {
                            await fsTool.writeFile(state.projectPath, filePlan.path, content.trim());
                            filesModified.push(filePlan.path);
                            this.log(state, `✅ Wrote file: ${filePlan.path} (${content.trim().length} chars)`);
                        } else {
                            this.log(state, `⚠️ Empty content for ${filePlan.path}, skipping.`, 'warn');
                        }
                    } catch (error) {
                        const errMsg = error instanceof Error ? error.message : String(error);
                        this.log(state, `❌ Failed to generate ${filePlan.path}: ${errMsg}`, 'error');
                    }
                })
            );

            // Commit changes
            if (filesModified.length > 0) {
                try {
                    await gitTool.commitAll(
                        state.projectPath,
                        `feat(agent): implement task ${state.taskId} - ${state.taskInput.substring(0, 50)}`,
                    );
                    this.log(state, `Committed ${filesModified.length} files to branch ${state.taskBranch}`);
                } catch (error) {
                    this.log(state, `Git commit failed: ${error}`, 'warn');
                }
            }

            this.log(state, `Implementation complete. ${filesModified.length}/${spec.filesToCreate.length} files written.`);

            return {
                filesModified,
                currentError: filesModified.length === 0 ? 'No files were generated' : '',
                retryCount: filesModified.length === 0 ? (state.retryCount || 0) + 1 : 0,
            };
        };
    }

    /**
     * Strip markdown code block wrappers if the LLM added them despite instructions.
     */
    private stripCodeBlocks(content: string, language: string): string {
        // Match ```language ... ``` or ``` ... ```
        const codeBlockRegex = new RegExp(
            '^\\s*```(?:' + language + '|\\w*)?\\s*\\n([\\s\\S]*?)\\n\\s*```\\s*$',
        );
        const match = content.match(codeBlockRegex);
        if (match) {
            return match[1];
        }

        // Also handle case where it starts with ``` but doesn't end with it
        if (content.trim().startsWith('```')) {
            const lines = content.trim().split('\n');
            // Remove first line (```lang) and last line if it's ```)
            lines.shift();
            if (lines[lines.length - 1]?.trim() === '```') {
                lines.pop();
            }
            return lines.join('\n');
        }

        return content;
    }

    private log(state: TaskState, message: string, level: 'info' | 'warn' | 'error' = 'info') {
        const method = level === 'info' ? 'log' : level;
        this.logger[method](`[Task ${state.taskId}] ${message}`);
        const entry = {
            timestamp: new Date().toISOString(),
            node: 'coder',
            level,
            message,
        };
        this.gateway.emitAgentLog(state.taskId, state.runId, entry);
        // Persist to DB (fire-and-forget)
        this.prisma.$executeRaw`
            UPDATE agent_runs SET logs = logs || ${JSON.stringify(entry)}::jsonb
            WHERE task_id = ${state.taskId} AND finished_at IS NULL
        `.catch(() => { });
    }
}
