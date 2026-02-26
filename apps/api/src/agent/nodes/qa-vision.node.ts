import { Injectable, Logger } from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { TaskState } from '../state';
import { PrismaService } from '../../prisma/prisma.service';
import { EventsGateway } from '../../gateway/events.gateway';
import { CommandTool } from '../tools/command.tool';
import { FileSystemTool } from '../tools/filesystem.tool';
import { AnthropicProvider } from '../providers/anthropic.provider';

const QA_GEN_SYSTEM_PROMPT = `You are a strict QA Engineer responsible for TDD (Test Driven Development).
Your goal is to generate a comprehensive test suite BEFORE the code is implemented, based on the requirements.

Process:
1. Analyze the task description and technical requirements.
2. Generate a test file using 'vitest' syntax that expects the feature to be implemented.
3. The tests MUST fail initially (Red phase of Red-Green-Refactor).
4. Output the test file content in a code block.

Rules:
- Use 'import { describe, it, expect } from "vitest";'
- Assume the implementation file will be at the expected path.
- Output the target test file path exactly as "FILE_PATH: <path>" on its own line.
- Then output the file content inside a standard markdown code block.

Example Output:
FILE_PATH: src/services/auth.service.spec.ts
\`\`\`typescript
import { describe, it, expect } from 'vitest';
// ... test code ...
\`\`\`
`;

@Injectable()
export class QAVisionNode {
    private readonly logger = new Logger(QAVisionNode.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
        private readonly anthropicProvider: AnthropicProvider,
    ) { }

    createNode(commandTool: CommandTool, fsTool: FileSystemTool) {
        return async (state: TaskState): Promise<Partial<TaskState>> => {
            this.log(state, 'Starting QA Phase...');

            // Determine mode: Generate Tests or Verify Implementation
            const existingTests = state.filesModified.filter(f => f.endsWith('.spec.ts') || f.endsWith('.test.ts'));
            const isVerification = existingTests.length > 0;

            if (!isVerification) {
                return this.generateTests(state, fsTool);
            } else {
                return this.verifyImplementation(state, commandTool, existingTests);
            }
        };
    }

    private async generateTests(state: TaskState, fsTool: FileSystemTool): Promise<Partial<TaskState>> {
        this.log(state, 'Test Generation Phase (Red Code)...');
        const updatedTask = await this.prisma.task.update({ where: { id: state.taskId }, data: { status: 'QA_GEN' } });
        this.gateway.emitTaskUpdated(state.projectId, updatedTask);

        try {
            const spec = state.spec;
            if (!spec) throw new Error('No spec available for test generation.');

            const llm = await this.anthropicProvider.getChatModel(state.ownerId, 0, [
                {
                    handleLLMNewToken: (token: string) => {
                        this.gateway.emitAgentThought(state.taskId, 'qa-vision', token);
                    },
                },
            ]);

            const prompt = `Task: "${state.taskInput}"
            
Technical Requirements:
${JSON.stringify(spec.technicalRequirements, null, 2)}

Planned Files:
${JSON.stringify(spec.filesToCreate, null, 2)}

Generate a main test file for this feature now.`;

            const response = await (llm as any).invoke([
                new SystemMessage(QA_GEN_SYSTEM_PROMPT),
                new HumanMessage(prompt),
            ]);

            if (response.usage_metadata) {
                await this.anthropicProvider.calculateAndSaveUsage(
                    state.taskId,
                    response.usage_metadata,
                    'claude-3-haiku-20240307'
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
            let testPlan: { testFilePath: string; testFileContent: string } | null = null;

            this.log(state, `Raw LLM generation content: ${content.substring(0, 500)}...`, 'debug');

            try {
                // Extract file path
                const pathMatch = content.match(/FILE_PATH:\s*([^\n]+)/);
                // Extract code content
                const codeMatch = content.match(/```(?:typescript|ts|javascript|js)?\s*([\s\S]*?)```/);

                if (pathMatch && codeMatch) {
                    testPlan = {
                        testFilePath: pathMatch[1].trim(),
                        testFileContent: codeMatch[1].trim()
                    };
                } else {
                    this.log(state, `Failed to find FILE_PATH or markdown code block.`, 'warn');
                }
            } catch (e: any) {
                this.log(state, `Failed to parse Test Generation plan: ${e.message}`, 'error');
            }

            if (!testPlan || !testPlan.testFilePath || !testPlan.testFileContent) {
                this.log(state, `Invalid test plan shape. Content missing.`, 'error');
                throw new Error('Failed to parse valid test plan format.');
            }

            this.log(state, `Writing test file: ${testPlan.testFilePath}`);
            await fsTool.writeFile(state.projectPath, testPlan.testFilePath, testPlan.testFileContent);

            return {
                filesModified: [...state.filesModified, testPlan.testFilePath],
                // We return 'passed: false' because in TDD we expect tests to exist but implementation might not be there yet.
                // Actually, for the AgentService flow, we need to signal that we are ready for Coding.
                // We can use a specific flag or just rely on the fact that we added a test file.
                qaResult: { passed: true, feedback: 'Tests generated. Ready for implementation.' },
            };

        } catch (error: any) {
            this.log(state, `Test Generation Failed: ${error.message}`, 'error');
            return { qaResult: { passed: false, feedback: `Error generating tests: ${error.message}` } };
        }
    }

    private async verifyImplementation(state: TaskState, commandTool: CommandTool, testFiles: string[]): Promise<Partial<TaskState>> {
        this.log(state, 'Verification Phase (Green/Refactor Code)...');
        const updatedTask = await this.prisma.task.update({ where: { id: state.taskId }, data: { status: 'QA' } });
        this.gateway.emitTaskUpdated(state.projectId, updatedTask);

        this.log(state, `Running tests: ${testFiles.join(', ')}`);

        // Execute vitest
        const cmdResult = await commandTool.execute('npm test', state.projectPath);

        const passed = cmdResult.exitCode === 0;
        const summary = passed
            ? `Tests Passed!\nOutput:\n${cmdResult.stdout.substring(0, 500)}`
            : `Tests Failed.\nError:\n${cmdResult.stderr.substring(0, 500) || cmdResult.stdout.substring(0, 500)}`;

        this.log(state, passed ? 'QA passed ✅' : 'QA failed ❌');

        // Persist summary
        await this.prisma.$executeRaw`
            UPDATE agent_runs 
            SET checkpoint_data = jsonb_set(coalesce(checkpoint_data, '{}'::jsonb), '{qa_summary}', ${JSON.stringify(summary)}::jsonb)
            WHERE id = ${state.runId}
        `.catch(() => { });

        return {
            qaResult: { passed, feedback: summary },
            currentError: passed ? '' : 'Tests failed',
        };
    }

    private log(state: TaskState, message: string, level: 'info' | 'warn' | 'error' | 'debug' = 'info') {
        const method = level === 'info' || level === 'debug' ? 'log' : level;
        this.logger[method](`[Task ${state.taskId}] ${message}`);
        const entry = {
            timestamp: new Date().toISOString(),
            node: 'qa_vision',
            level,
            message,
        };
        this.gateway.emitAgentLog(state.taskId, state.runId, entry);
        this.prisma.$executeRaw`
            UPDATE agent_runs SET logs = logs || ${JSON.stringify(entry)}::jsonb
            WHERE task_id = ${state.taskId} AND finished_at IS NULL
        `.catch(() => { });
    }
}
