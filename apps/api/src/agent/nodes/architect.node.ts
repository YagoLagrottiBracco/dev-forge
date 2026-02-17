import { Injectable, Logger } from '@nestjs/common';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { TaskState } from '../state';
import { PrismaService } from '../../prisma/prisma.service';
import { EventsGateway } from '../../gateway/events.gateway';
import { MemoryService } from '../memory/memory.service';

const MAX_RETRIES = 3;

const ARCHITECT_SYSTEM_PROMPT = `You are a Senior Software Architect. Your job is to analyze a development task and produce a detailed technical specification.

You MUST respond with a valid JSON object in the following format (and nothing else):
{
  "mermaidGraph": "graph TD\\n  A[Start] --> B[Process]\\n  B --> C[End]",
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
  ],
  "subTasks": [
    {
      "id": "frontend",
      "role": "Frontend Specialist",
      "description": "Implement UI components and pages",
      "files": ["src/app/page.tsx", "src/components/ui/button.tsx"]
    },
    {
      "id": "backend",
      "role": "Backend Specialist", 
      "description": "Implement API endpoints and database schema",
      "files": ["src/api/users.controller.ts", "prisma/schema.prisma"]
    }
  ]
}

Rules:
1. "mermaidGraph" MUST be a simple flowchart. NO code blocks, NO class definitions, NO functions.
2. Use ONLY this syntax: NodeA[Label] --> NodeB[Label]
3. "filesToCreate" must list ALL files needed to implement the task.
4. "subTasks" is OPTIONAL but RECOMMENDED for complex tasks. It splits the work into parallel tracks.
5. If using subTasks, ensure EVERY file in "filesToCreate" is assigned to exactly one subTask.
6. Keep the graph SIMPLE. detailed logic belongs in the code, not the diagram.`;

/**
 * Architect Node: Uses LLM to generate a technical spec
 * with Mermaid diagram and file plan.
 */

@Injectable()
export class ArchitectNode {
    private readonly logger = new Logger(ArchitectNode.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
        private readonly memoryService: MemoryService,
    ) { }

    /**
     * Creates the architect node function for the LangGraph.
     */
    createNode(llm: BaseChatModel, codebaseSearch: any) {
        return async (state: TaskState): Promise<Partial<TaskState>> => {
            this.log(state, 'Starting architecture analysis...');

            // FAST-FORWARD: If already approved (e.g. resuming after server restart), skip LLM
            if (state.approvalStatus === true) {
                // ... (existing logic)
            }

            // Retrieve relevant ADRs
            this.log(state, 'Consulting Long-Term Memory (ADRs)...');
            const relevantADRs = await this.memoryService.searchDecisions(state.taskInput, state.projectId);
            const adrContext = relevantADRs.length > 0
                ? `\n\nIMPORTANT: You must adhere to the following Architectural Decision Records (ADRs):\n${relevantADRs.map(adr => `- [${adr.title}]: ${adr.content}`).join('\n')}`
                : '';

            if (relevantADRs.length > 0) {
                this.log(state, `Found ${relevantADRs.length} relevant ADRs: ${relevantADRs.map(a => a.title).join(', ')}`);
            }

            const rejectionContext = state.rejectionFeedback
                ? `\n\nPREVIOUS ATTEMPT WAS REJECTED. Feedback: "${state.rejectionFeedback}"\nPlease address this feedback in your new design.`
                : '';

            let lastError = '';
            for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
                try {
                    const retryContext = lastError
                        ? `\n\nYour previous response was invalid: ${lastError}\nPlease fix and respond with valid JSON only.`
                        : '';

                    const llmWithTools = (llm as any).bindTools
                        ? (llm as any).bindTools([codebaseSearch])
                        : llm;

                    if (!(llm as any).bindTools) {
                        this.logger.warn('LLM does not support bindTools, skipping tool binding.');
                    }
                    const response = await llmWithTools.invoke([
                        new SystemMessage(ARCHITECT_SYSTEM_PROMPT + adrContext),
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

                    // Pre-clean common issues in small models
                    const jsonString = jsonMatch[1].trim();

                    let parsed: any;
                    try {
                        parsed = JSON.parse(jsonString);
                    } catch (e) {
                        lastError = 'Invalid JSON format: ' + (e instanceof Error ? e.message : String(e));
                        this.log(state, `Attempt ${attempt + 1}: JSON parse failed, retrying...`, 'warn');
                        continue;
                    }

                    // Validate Mermaid syntax (basic check)
                    if (!parsed.mermaidGraph || typeof parsed.mermaidGraph !== 'string') {
                        lastError = 'Missing or invalid mermaidGraph field';
                        this.log(state, `Attempt ${attempt + 1}: Invalid Mermaid, retrying...`, 'warn');
                        continue;
                    }

                    // Sanitize Mermaid: remove lines that look like code but aren't inside a subgraph
                    parsed.mermaidGraph = this.sanitizeMermaid(parsed.mermaidGraph);

                    if (!this.validateMermaid(parsed.mermaidGraph)) {
                        // Fallback to a simple graph if invalid
                        this.log(state, `Attempt ${attempt + 1}: Mermaid invalid, using fallback.`, 'warn');
                        parsed.mermaidGraph = `graph TD\n  A[Analysis Completed] --> B[Start Coding]\n  B --> C[Verify]`;
                    }

                    if (!Array.isArray(parsed.filesToCreate) || parsed.filesToCreate.length === 0) {
                        lastError = 'filesToCreate must be a non-empty array';
                        this.log(state, `Attempt ${attempt + 1}: Invalid filesToCreate, retrying...`, 'warn');
                        continue;
                    }

                    // Save spec to database
                    await this.prisma.spec.upsert({
                        where: { taskId: state.taskId },
                        create: {
                            taskId: state.taskId,
                            mermaidGraph: parsed.mermaidGraph,
                            technicalRequirements: parsed.technicalRequirements || {},
                            filesToCreate: parsed.filesToCreate,
                            subTasks: parsed.subTasks || [],
                        },
                        update: {
                            mermaidGraph: parsed.mermaidGraph,
                            technicalRequirements: parsed.technicalRequirements || {},
                            filesToCreate: parsed.filesToCreate,
                            subTasks: parsed.subTasks || [],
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

    private sanitizeMermaid(graph: string): string {
        // Remove markdown code blocks if present
        let clean = graph.replace(/```mermaid/g, '').replace(/```/g, '').trim();

        // Ensure it starts with a valid directive
        if (!this.validateMermaid(clean)) {
            // If missing 'graph TD' or similar, try to prepend it if it looks like a graph
            if (clean.includes('-->')) {
                clean = 'graph TD\n' + clean;
            }
        }

        return clean;
    }

    private validateMermaid(graph: string): boolean {
        const trimmed = graph.trim();
        const validStarts = ['graph ', 'flowchart ', 'sequenceDiagram', 'classDiagram', 'stateDiagram'];
        return validStarts.some((start) => trimmed.startsWith(start));
    }

    private log(state: TaskState, message: string, level: 'info' | 'warn' | 'error' = 'info') {
        const method = level === 'info' ? 'log' : level;
        this.logger[method](`[Task ${state.taskId}] ${message}`);
        const entry = {
            timestamp: new Date().toISOString(),
            node: 'architect',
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
