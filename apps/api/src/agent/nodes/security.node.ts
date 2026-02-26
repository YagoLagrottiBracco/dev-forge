import { Injectable, Logger } from '@nestjs/common';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { TaskState } from '../state';
import { CommandTool } from '../tools/command.tool';
import { FileSystemTool } from '../tools/filesystem.tool';
import { PrismaService } from '../../prisma/prisma.service';
import { EventsGateway } from '../../gateway/events.gateway';
import { AnthropicProvider } from '../providers/anthropic.provider';

const SECURITY_SYSTEM_PROMPT = `You are a Lead Security Engineer. Review the following code changes for security vulnerabilities.
Focus on:
1. SQL Injection
2. XSS (Cross-Site Scripting)
3. Hardcoded Secrets (API Keys, passwords)
4. Insecure Dependencies
5. Logic flaws that could bypass authentication/authorization.

Return a JSON object:
{
  "passed": boolean,
  "issues": ["Issue 1", "Issue 2"]
}
If there are no issues, return "passed": true and an empty issues list.`;

@Injectable()
export class SecurityNode {
    private readonly logger = new Logger(SecurityNode.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
        private readonly anthropicProvider: AnthropicProvider,
    ) { }

    createNode(commandTool: CommandTool, fsTool: FileSystemTool) {
        return async (state: TaskState): Promise<Partial<TaskState>> => {
            this.log(state, 'Starting Security Review...');
            const issues: string[] = [];

            const llm = await this.anthropicProvider.getChatModel(state.ownerId, 0, [
                {
                    handleLLMNewToken: (token: string) => {
                        this.gateway.emitAgentThought(state.taskId, 'security', token);
                    },
                },
            ]);

            // 1. Static Analysis: Secret Scanning (Regex)
            const secretPatterns = [
                /(?:api[-_]?key|access[-_]?token|secret[-_]?key)\s*[:=]\s*['"][a-zA-Z0-9_\-]{20,}['"]/i,
                /-----BEGIN PRIVATE KEY-----/,
            ];

            for (const file of state.filesModified) {
                if (file.endsWith('.json') || file.endsWith('.lock')) continue;
                try {
                    const content = await fsTool.readFile(state.projectPath, file);
                    for (const pattern of secretPatterns) {
                        if (pattern.test(content)) {
                            issues.push(`Potential hardcoded secret found in ${file}`);
                            break; // Report once per file
                        }
                    }
                } catch (e) {
                    this.logger.warn(`Failed to read file ${file} for security scan`);
                }
            }

            // 2. Dependency Check (npm audit) - Only if package.json executed
            if (state.filesModified.some(f => f.includes('package.json'))) {
                this.log(state, 'Running npm audit...');
                try {
                    const auditResult = await commandTool.execute('npm audit --json', state.projectPath);
                    const auditJson = JSON.parse(auditResult.stdout);
                    if (auditJson.metadata?.vulnerabilities?.high > 0 || auditJson.metadata?.vulnerabilities?.critical > 0) {
                        issues.push(`npm audit found ${auditJson.metadata.vulnerabilities.high} high and ${auditJson.metadata.vulnerabilities.critical} critical vulnerabilities.`);
                    }
                } catch (e) {
                    this.logger.warn('npm audit failed or could not be parsed code ' + e);
                }
            }

            // 3. LLM Code Review
            if (state.filesModified.length > 0) {
                this.log(state, 'Running LLM Security Review...');
                try {
                    // Collect code snippets (limit to avoid token overflow)
                    let codeContext = '';
                    for (const file of state.filesModified.slice(0, 5)) { // Limit to 5 files
                        if (file.endsWith('.test.ts') || file.endsWith('.spec.ts')) continue;
                        try {
                            const content = await fsTool.readFile(state.projectPath, file);
                            codeContext += `\n--- ${file} ---\n${content.substring(0, 5000)}\n`;
                        } catch (e) { }
                    }

                    if (codeContext) {
                        const response = await (llm as any).invoke([
                            new SystemMessage(SECURITY_SYSTEM_PROMPT),
                            new HumanMessage(`Review these changes:\n${codeContext}`),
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
                        const jsonMatch = content.match(/(\{[\s\S]*\})/);
                        if (jsonMatch) {
                            const result = JSON.parse(jsonMatch[1]);
                            if (!result.passed && Array.isArray(result.issues)) {
                                issues.push(...result.issues.map((i: string) => `LLM: ${i}`));
                            }
                        }
                    }
                } catch (e) {
                    this.logger.warn('LLM Security Review failed: ' + e);
                }
            }

            const passed = issues.length === 0;
            this.log(state, passed ? 'Security Check Passed ✅' : `Security Check Failed ❌ (${issues.length} issues)`);

            return {
                securityCheckResult: {
                    passed,
                    issues,
                },
                // If security failed, we might want to stop or feedback to coder.
                // For now, we just report it.
                currentError: passed ? '' : `Security Issues Found:\n${issues.join('\n')}`,
            };
        };
    }

    private log(state: TaskState, message: string, level: 'info' | 'warn' | 'error' = 'info') {
        const method = level === 'info' ? 'log' : level;
        this.logger[method](`[Task ${state.taskId}] ${message}`);
        const entry = {
            timestamp: new Date().toISOString(),
            node: 'security',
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
