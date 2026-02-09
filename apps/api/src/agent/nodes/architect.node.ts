import { Injectable, Logger } from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { TaskState } from '../state';
import { PrismaService } from '../../prisma/prisma.service';
import { EventsGateway } from '../../gateway/events.gateway';

const MAX_RETRIES = 3;

const ARCHITECT_SYSTEM_PROMPT = `You are a Senior Software Architect. Your job is to analyze a development task and produce a detailed technical specification.

You MUST respond with a valid JSON object in the following format (and nothing else outside the JSON):
{
  "mermaidGraph": "graph TD\\n  A[Component] --> B[Component]\\n  ...",
  "technicalRequirements": {
    "framework": "...",
    "dependencies": ["..."],
    "architecture": "...",
    "notes": "..."
  },
  "filesToCreate": [
    {
      "path": "relative/path/to/file.ts",
      "description": "What this file does",
      "language": "typescript"
    }
  ]
}

Rules:
1. The mermaidGraph MUST be valid Mermaid syntax. Use "graph TD" or "flowchart TD" only.
2. The filesToCreate must list ALL files needed to implement the task.
3. Be thorough but practical. Focus on production-ready architecture.
4. Include test files in filesToCreate.`;

/**
 * Architect Node: Uses DeepSeek R1 to generate a technical spec
 * with Mermaid diagram and file plan.
 */
@Injectable()
export class ArchitectNode {
    private readonly logger = new Logger(ArchitectNode.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
    ) { }

    /**
     * Creates the architect node function for the LangGraph.
     */
    createNode(llm: BaseChatModel) {
        return async (state: TaskState): Promise<Partial<TaskState>> => {
            this.log(state, 'Starting architecture analysis...');

            const rejectionContext = state.rejectionFeedback
                ? `\n\nPREVIOUS ATTEMPT WAS REJECTED. Feedback: "${state.rejectionFeedback}"\nPlease address this feedback in your new design.`
                : '';

            let lastError = '';
            for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
                try {
                    const retryContext = lastError
                        ? `\n\nYour previous response was invalid: ${lastError}\nPlease fix and respond with valid JSON only.`
                        : '';

                    const response = await llm.invoke([
                        new SystemMessage(ARCHITECT_SYSTEM_PROMPT),
                        new HumanMessage(
                            `Task: ${state.taskInput}${rejectionContext}${retryContext}`,
                        ),
                    ]);

                    const content = typeof response.content === 'string'
                        ? response.content
                        : JSON.stringify(response.content);

                    // Extract JSON from response (handle markdown code blocks)
                    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) ||
                        content.match(/(\{[\s\S]*\})/);

                    if (!jsonMatch) {
                        lastError = 'No JSON found in response';
                        this.log(state, `Attempt ${attempt + 1}: No JSON found, retrying...`, 'warn');
                        continue;
                    }

                    const parsed = JSON.parse(jsonMatch[1].trim());

                    // Validate Mermaid syntax (basic check)
                    if (!parsed.mermaidGraph || typeof parsed.mermaidGraph !== 'string') {
                        lastError = 'Missing or invalid mermaidGraph field';
                        this.log(state, `Attempt ${attempt + 1}: Invalid Mermaid, retrying...`, 'warn');
                        continue;
                    }

                    if (!this.validateMermaid(parsed.mermaidGraph)) {
                        lastError = 'Mermaid graph has invalid syntax. Must start with "graph" or "flowchart"';
                        this.log(state, `Attempt ${attempt + 1}: Mermaid validation failed, retrying...`, 'warn');
                        continue;
                    }

                    if (!Array.isArray(parsed.filesToCreate) || parsed.filesToCreate.length === 0) {
                        lastError = 'filesToCreate must be a non-empty array';
                        this.log(state, `Attempt ${attempt + 1}: Invalid filesToCreate, retrying...`, 'warn');
                        continue;
                    }

                    // Save spec to database
                    const spec = await this.prisma.spec.upsert({
                        where: { taskId: state.taskId },
                        create: {
                            taskId: state.taskId,
                            mermaidGraph: parsed.mermaidGraph,
                            technicalRequirements: parsed.technicalRequirements || {},
                            filesToCreate: parsed.filesToCreate,
                        },
                        update: {
                            mermaidGraph: parsed.mermaidGraph,
                            technicalRequirements: parsed.technicalRequirements || {},
                            filesToCreate: parsed.filesToCreate,
                            approved: false,
                            version: { increment: 1 },
                        },
                    });

                    // Update task status
                    await this.prisma.task.update({
                        where: { id: state.taskId },
                        data: { status: 'APPROVAL' },
                    });

                    this.log(state, `Architecture complete. ${parsed.filesToCreate.length} files planned.`);

                    return {
                        spec: {
                            mermaidGraph: parsed.mermaidGraph,
                            technicalRequirements: parsed.technicalRequirements || {},
                            filesToCreate: parsed.filesToCreate,
                        },
                        messages: [response],
                        currentError: '',
                        retryCount: 0,
                    };
                } catch (error) {
                    lastError = error instanceof Error ? error.message : String(error);
                    this.log(state, `Attempt ${attempt + 1} failed: ${lastError}`, 'error');
                }
            }

            // All retries exhausted
            this.log(state, `Architecture failed after ${MAX_RETRIES} attempts`, 'error');
            return {
                currentError: `Architect failed after ${MAX_RETRIES} retries: ${lastError}`,
                retryCount: MAX_RETRIES,
            };
        };
    }

    private validateMermaid(graph: string): boolean {
        const trimmed = graph.trim();
        const validStarts = ['graph ', 'flowchart ', 'sequenceDiagram', 'classDiagram', 'stateDiagram'];
        return validStarts.some((start) => trimmed.startsWith(start));
    }

    private log(state: TaskState, message: string, level: 'info' | 'warn' | 'error' = 'info') {
        this.logger[level](`[Task ${state.taskId}] ${message}`);
        this.gateway.emitAgentLog(state.taskId, state.runId, {
            timestamp: new Date().toISOString(),
            node: 'architect',
            level,
            message,
        });
    }
}
