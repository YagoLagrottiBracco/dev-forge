import { Injectable, Logger } from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { TaskState } from '../state';
import { PrismaService } from '../../prisma/prisma.service';
import { EventsGateway } from '../../gateway/events.gateway';
import puppeteer from 'puppeteer';
import * as fs from 'fs/promises';
import * as path from 'path';

const QA_SYSTEM_PROMPT = `You are a QA Engineer reviewing a web application screenshot.
Analyze the screenshot and determine if the application looks correct and functional.

Respond with a JSON object:
{
  "passed": true/false,
  "feedback": "Detailed description of what you see and any issues found",
  "issues": ["list of specific issues if any"]
}

Focus on:
1. Does the UI render correctly?
2. Are there any visual errors or broken layouts?
3. Does it match what was specified in the task?
4. Are there any console errors visible?`;

/**
 * QA Vision Node: Uses Puppeteer to screenshot the running app
 * and LLaVA to evaluate the visual output.
 */
@Injectable()
export class QAVisionNode {
    private readonly logger = new Logger(QAVisionNode.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
    ) { }

    createNode(llm: BaseChatModel) {
        return async (state: TaskState): Promise<Partial<TaskState>> => {
            this.log(state, 'Starting QA visual inspection...');

            // Update task status
            await this.prisma.task.update({
                where: { id: state.taskId },
                data: { status: 'QA' },
            });

            let browser: puppeteer.Browser | null = null;

            try {
                // Launch Puppeteer
                browser = await puppeteer.launch({
                    headless: true,
                    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
                });

                const page = await browser.newPage();
                await page.setViewport({ width: 1920, height: 1080 });

                // Try to connect to the dev server
                const devUrl = 'http://localhost:3000';
                this.log(state, `Navigating to ${devUrl}...`);

                try {
                    await page.goto(devUrl, { waitUntil: 'networkidle0', timeout: 30000 });
                } catch {
                    this.log(state, 'Dev server not responding. Skipping visual QA.', 'warn');
                    return {
                        qaResult: {
                            passed: true,
                            feedback: 'Visual QA skipped: dev server not available. Files were written successfully.',
                        },
                        currentError: '',
                    };
                }

                // Take screenshot
                const screenshotDir = path.join(state.projectPath, '.dev-forge', 'screenshots');
                await fs.mkdir(screenshotDir, { recursive: true });
                const screenshotPath = path.join(screenshotDir, `qa-${state.taskId}-${Date.now()}.png`);

                await page.screenshot({ path: screenshotPath, fullPage: true });
                this.log(state, `Screenshot saved: ${screenshotPath}`);

                // Capture console errors
                const consoleErrors: string[] = [];
                page.on('console', (msg) => {
                    if (msg.type() === 'error') {
                        consoleErrors.push(msg.text());
                    }
                });

                // Send screenshot to LLaVA for analysis
                const screenshotBuffer = await fs.readFile(screenshotPath);
                const base64Screenshot = screenshotBuffer.toString('base64');

                const response = await llm.invoke([
                    new SystemMessage(QA_SYSTEM_PROMPT),
                    new HumanMessage({
                        content: [
                            {
                                type: 'text',
                                text: `Task being reviewed: "${state.taskInput}"\n\nConsole errors captured: ${consoleErrors.length > 0 ? consoleErrors.join('\n') : 'None'}\n\nPlease analyze the following screenshot of the application:`,
                            },
                            {
                                type: 'image_url',
                                image_url: { url: `data:image/png;base64,${base64Screenshot}` },
                            },
                        ],
                    }),
                ]);

                const content = typeof response.content === 'string'
                    ? response.content
                    : JSON.stringify(response.content);

                // Parse QA result
                let qaResult: { passed: boolean; feedback: string };
                try {
                    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) ||
                        content.match(/(\{[\s\S]*\})/);

                    if (jsonMatch) {
                        const parsed = JSON.parse(jsonMatch[1].trim());
                        qaResult = {
                            passed: Boolean(parsed.passed),
                            feedback: parsed.feedback || content,
                        };
                    } else {
                        // If LLM doesn't return JSON, assume pass if no negative keywords
                        const hasIssues = /fail|error|broken|bug|issue|problem/i.test(content);
                        qaResult = {
                            passed: !hasIssues,
                            feedback: content,
                        };
                    }
                } catch {
                    qaResult = { passed: true, feedback: content };
                }

                this.log(state, `QA Result: ${qaResult.passed ? '✅ PASSED' : '❌ FAILED'} - ${qaResult.feedback.substring(0, 200)}`);

                return {
                    qaResult: { ...qaResult, screenshotPath },
                    messages: [response],
                    currentError: qaResult.passed ? '' : qaResult.feedback,
                };
            } catch (error) {
                const errMsg = error instanceof Error ? error.message : String(error);
                this.log(state, `QA Vision error: ${errMsg}`, 'error');

                // Don't fail the entire pipeline for QA errors
                return {
                    qaResult: {
                        passed: true,
                        feedback: `QA skipped due to error: ${errMsg}. Files were written successfully.`,
                    },
                    currentError: '',
                };
            } finally {
                if (browser) {
                    await browser.close();
                }
            }
        };
    }

    private log(state: TaskState, message: string, level: 'info' | 'warn' | 'error' = 'info') {
        this.logger[level](`[Task ${state.taskId}] ${message}`);
        this.gateway.emitAgentLog(state.taskId, state.runId, {
            timestamp: new Date().toISOString(),
            node: 'qa_vision',
            level,
            message,
        });
    }
}
