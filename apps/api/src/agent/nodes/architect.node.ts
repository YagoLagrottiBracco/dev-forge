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
  "mermaidGraph": "graph TD\\n  A[Start] --> B[Process]",
  "technicalRequirements": {
    "stackOptions": [
      {
        "name": "Recommended: Next.js + PostgreSQL",
        "score": 95,
        "reason": "Best fit for scalability and SEO...",
        "technologies": ["Next.js", "Prisma", "PostgreSQL", "TailwindCSS"],
        "pros": ["Type-safe", "Great community support"],
        "cons": ["Higher learning curve"]
      }
    ],
    "diagrams": [
      {
        "type": "classDiagram",
        "title": "Data Model",
        "content": "classDiagram\\n  User <|-- Admin"
      }
    ],
    "framework": "Next.js",
    "dependencies": ["prisma", "zod"],
    "architecture": "Monorepo / Modular",
    "notes": "..."
  },
  "filesToCreate": [
    {
      "path": "src/app/page.tsx",
      "description": "Landing page",
      "language": "tsx"
    }
  ],
  "subTasks": [
    { "id": "frontend", "role": "Frontend Specialist", "description": "...", "files": ["src/app/page.tsx"] }
  ]
}

Rules:
1. **Stack Recommendations**: You MUST analyze the task and propose the best tech stack.
   - If this is the FIRST task, provide up to 3 options in "stackOptions".
   - If this is NOT the first task, ONLY provide "stackOptions" if you recommend a SIGNIFICANT CHANGE or ADDITION (e.g. adding Redis, changing UI lib).
   - If no stack change is required, set "stackOptions": [] (empty array).
   - "score" is 0-100 indicating confidence.
   - "technicalRequirements.framework" and "dependencies" should reflect the *best* option (index 0).

2. **Diagrams**: You MUST provide diagrams to plain complexity.
   - "mermaidGraph" MUST be the high-level System Flow (flowchart).
   - "technicalRequirements.diagrams" MUST contain additional diagrams ONLY IF NECESSARY (e.g., Class Diagram for DB schema, Sequence Diagram for complex flows).
   - Judges usage: DO NOT overload with useless diagrams.

3. **Files**: List ALL files needed.
4. **SubTasks**: Split work if complex.
5. **Output**: JSON ONLY. No markdown fencing outside the string.`;

/**
 * Architect Node: Uses LLM to generate a technical spec
 * with Mermaid diagram and file plan.
 */

import { AnthropicProvider } from '../providers/anthropic.provider';

@Injectable()
export class ArchitectNode {
    private readonly logger = new Logger(ArchitectNode.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly gateway: EventsGateway,
        private readonly memoryService: MemoryService,
        private readonly anthropicProvider: AnthropicProvider,
    ) { }

    /**
     * Creates the architect node function for the LangGraph.
     */
    createNode(codebaseSearch: any) {
        return async (state: TaskState): Promise<Partial<TaskState>> => {
            this.log(state, 'Starting architecture analysis...');

            // FAST-FORWARD: If already approved (e.g. resuming after server restart), skip LLM
            if (state.approvalStatus === true) {
                this.log(state, 'Architecture already approved. Skipping generation.');
                return {};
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

            // Detect current tech stack (to conditionally ask for stack options)
            // We'll peek at the file system via codebaseSearch tool or just assume empty if first task
            // For now, let's look at the project's existing specs or utilize a memory/project service method if available.
            // Since we don't have direct access to ProjectsService here easily without circular deps, let's use a simple heuristic:
            // If this is the FIRST task (no other tasks in DB for this project), we force stack generation.
            // Otherwise, we tell LLM global stack exists and only propose changes if needed.

            const existingTasksCount = await this.prisma.task.count({
                where: { projectId: state.projectId, id: { not: state.taskId } }
            });
            const isFirstTask = existingTasksCount === 0;

            const stackContext = isFirstTask
                ? `\n\nCONTEXT: This is the FIRST task for this project. You MUST propose a Tech Stack.`
                : `\n\nCONTEXT: This is an existing project.
                   - EXISTING STACK: (Analyze the code/ADRs to infer).
                   - RULE: Only provide "stackOptions" if you recommend ADDING a new key technology (e.g. adding Redis, switching CSS framework) or if the stack is undefined.
                   - If no stack changes are needed, return "stackOptions": [] (empty array).`;

            const rejectionContext = state.rejectionFeedback
                ? `\n\nPREVIOUS ATTEMPT WAS REJECTED. Feedback: "${state.rejectionFeedback}"\nPlease address this feedback in your new design.`
                : '';

            // Get LLM Model
            const ownerId = await this.prisma.project.findUnique({
                where: { id: state.projectId },
                select: { ownerId: true }
            }).then(p => p?.ownerId || 'default');

            const llm = await this.anthropicProvider.getChatModel(ownerId, 0, [
                {
                    handleLLMNewToken: (token: string) => {
                        this.gateway.emitAgentThought(state.taskId, 'architect', token);
                    },
                },
            ]);

            let lastError = '';
            for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
                try {
                    const retryContext = lastError
                        ? `\n\nYour previous response was invalid: ${lastError}\nPlease fix and respond with valid JSON only.`
                        : '';

                    const response = await (llm as any).invoke([
                        new SystemMessage(ARCHITECT_SYSTEM_PROMPT + adrContext + stackContext),
                        new HumanMessage(
                            `Task: ${state.taskInput}${rejectionContext}${retryContext}`,
                        ),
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

                    // Extract JSON if wrapped in markdown
                    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) ||
                        content.match(/\{[\s\S]*\}/);

                    if (!jsonMatch) {
                        this.log(state, `Attempt ${attempt + 1}: No JSON found, retrying...`, 'warn');
                        lastError = 'No JSON found in response';
                        continue;
                    }

                    const jsonStr = jsonMatch[1] || jsonMatch[0];
                    let parsed: any;
                    try {
                        parsed = JSON.parse(jsonStr);
                    } catch (e: any) {
                        this.log(state, `Attempt ${attempt + 1}: JSON parse failed, retrying...`, 'warn');
                        lastError = `JSON parse error: ${e.message}`;
                        continue;
                    }

                    // Validate Mermaid
                    if (!this.validateMermaid(parsed.mermaidGraph)) {
                        this.log(state, `Attempt ${attempt + 1}: Invalid Mermaid, retrying...`, 'warn');

                        // Fallback simple graph if LLM keeps failing
                        if (attempt === MAX_RETRIES - 1) {
                            this.log(state, `Attempt ${attempt + 1}: Mermaid invalid, using fallback.`, 'warn');
                            parsed.mermaidGraph = `graph TD\n  A[Analysis Completed] --> B[Start Coding]\n  B --> C[Verify]`;
                        } else {
                            lastError = 'Invalid Mermaid syntax (ensure lines form a loop or valid path)';
                            continue;
                        }
                    }

                    // Validate filesToCreate
                    if (!Array.isArray(parsed.filesToCreate) || parsed.filesToCreate.length === 0) {
                        this.log(state, `Attempt ${attempt + 1}: Invalid filesToCreate, retrying...`, 'warn');
                        lastError = 'filesToCreate must be a non-empty array';
                        continue;
                    }

                    // Success!
                    // Ensure strict typing for the prompt details
                    const technicalRequirements = parsed.technicalRequirements || {};

                    this.log(state, `Architecture complete. ${parsed.filesToCreate.length} files planned.`);

                    // Save spec to database
                    await this.prisma.spec.upsert({
                        where: { taskId: state.taskId },
                        create: {
                            taskId: state.taskId,
                            mermaidGraph: parsed.mermaidGraph,
                            technicalRequirements,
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

                    return {
                        spec: {
                            mermaidGraph: parsed.mermaidGraph,
                            technicalRequirements: parsed.technicalRequirements || {},
                            filesToCreate: parsed.filesToCreate,
                            subTasks: parsed.subTasks || [],
                        },
                        currentError: '',
                    };

                } catch (error: any) {
                    lastError = error instanceof Error ? error.message : String(error);
                    this.log(state, `Attempt ${attempt + 1} failed: ${lastError}`, 'error');
                }
            }

            this.log(state, `Architecture failed after ${MAX_RETRIES} attempts`, 'error');
            return {
                currentError: `Architect failed after ${MAX_RETRIES} retries: ${lastError}`,
            };
        };
    }

    private sanitizeMermaid(graph: string): string {
        // Remove markdown code blocks if present
        let clean = graph.replace(/```mermaid/g, '').replace(/```/g, '').trim();

        // Fix common LLM mistakes
        clean = clean
            .replace(/class Diagram/g, 'classDiagram')
            .replace(/\|---/g, '<|--')
            .replace(/---\|/g, '--|>');

        // Ensure it starts with a valid directive
        if (!this.validateMermaid(clean)) {
            // If missing directive...
            if (clean.includes('-->') && !clean.includes('class ')) {
                clean = 'graph TD\n' + clean;
            } else if (clean.trim().startsWith('class ')) {
                clean = 'classDiagram\n' + clean;
            }
        }

        return clean;
    }

    private validateMermaid(graph: string): boolean {
        if (!graph) return false;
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
