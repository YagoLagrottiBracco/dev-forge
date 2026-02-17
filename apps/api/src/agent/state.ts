import { Annotation } from '@langchain/langgraph';
import { BaseMessage } from '@langchain/core/messages';

/**
 * LangGraph state for the agent workflow.
 * This is the data that flows through all nodes in the graph.
 */
export const TaskStateAnnotation = Annotation.Root({
    /** LangChain message history */
    messages: Annotation<BaseMessage[]>({
        reducer: (prev, next) => [...prev, ...next],
        default: () => [],
    }),

    /** Original task input */
    taskInput: Annotation<string>(),

    /** Task ID from database */
    taskId: Annotation<string>(),

    /** Project ID from database */
    projectId: Annotation<string>(),

    /** Absolute path to project directory */
    projectPath: Annotation<string>(),

    /** Git branch assigned to this task */
    taskBranch: Annotation<string>(),

    /** Current spec (Mermaid + files plan) */
    spec: Annotation<{
        mermaidGraph: string;
        technicalRequirements: Record<string, unknown>;
        filesToCreate: Array<{ path: string; description: string; language: string }>;
        subTasks?: Array<{ id: string; role: string; description: string; files: string[] }>;
    } | null>({
        reducer: (_prev, next) => next,
        default: () => null,
    }),

    /** Approval status: null = pending, true = approved, false = rejected */
    approvalStatus: Annotation<boolean | null>({
        reducer: (_prev, next) => next,
        default: () => null,
    }),

    /** Rejection feedback from human (General) */
    rejectionFeedback: Annotation<string>({
        reducer: (_prev, next) => next,
        default: () => '',
    }),

    /** Feedback type: 'general' (entire task) or 'specific' (per file) */
    feedbackType: Annotation<'general' | 'specific'>({
        reducer: (_prev, next) => next,
        default: () => 'general',
    }),

    /** Specific feedback per file: { "src/auth.ts": "Fix regex" } */
    specificFeedback: Annotation<Record<string, string>>({
        reducer: (_prev, next) => next,
        default: () => ({}),
    }),

    /** Files created/modified by the coder */
    filesModified: Annotation<string[]>({
        reducer: (prev, next) => [...new Set([...prev, ...next])],
        default: () => [],
    }),

    /** Current error (for self-healing loops) */
    currentError: Annotation<string>({
        reducer: (_prev, next) => next,
        default: () => '',
    }),

    /** Number of retry attempts for current node */
    retryCount: Annotation<number>({
        reducer: (_prev, next) => next,
        default: () => 0,
    }),

    /** QA result */
    qaResult: Annotation<{
        passed: boolean;
        feedback: string;
        screenshotPath?: string;
    } | null>({
        reducer: (_prev, next) => next,
        default: () => null,
    }),

    /** Security check result */
    securityCheckResult: Annotation<{
        passed: boolean;
        issues: string[];
    } | null>({
        reducer: (_prev, next) => next,
        default: () => null,
    }),

    /** Agent run ID for logging */
    runId: Annotation<string>(),
});

export type TaskState = typeof TaskStateAnnotation.State;
