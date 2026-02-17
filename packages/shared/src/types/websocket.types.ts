import { AgentLogEntry } from './agent.types';

// ─── WebSocket Event Names ────────────────────────────────

export const WS_EVENTS = {
    /** Client joins a task room */
    JOIN_TASK: 'task:join',
    /** Client leaves a task room */
    LEAVE_TASK: 'task:leave',
    /** Server emits a log line */
    AGENT_LOG: 'agent:log',
    /** Server emits status change */
    AGENT_STATUS: 'agent:status',
    /** Server emits when approval is needed */
    APPROVAL_REQUIRED: 'agent:approval_required',
    /** Server emits on task completion */
    TASK_COMPLETED: 'agent:task_completed',
    /** Client joins a project room */
    JOIN_PROJECT: 'project:join',
    /** Client leaves a project room */
    LEAVE_PROJECT: 'project:leave',
    /** Server emits when a task is created */
    TASK_CREATED: 'project:task_created',
    /** Server emits when a task is updated */
    TASK_UPDATED: 'project:task_updated',
    /** Server emits when a task is deleted */
    TASK_DELETED: 'project:task_deleted',
} as const;

// ─── WebSocket Payloads ───────────────────────────────────

export interface JoinTaskPayload {
    taskId: string;
}

export interface JoinProjectPayload {
    projectId: string;
}

export interface AgentLogPayload {
    taskId: string;
    runId: string;
    entry: AgentLogEntry;
}

export interface AgentStatusPayload {
    taskId: string;
    runId: string;
    status: string;
    node: string;
}

export interface ApprovalRequiredPayload {
    taskId: string;
    runId: string;
    specId: string;
    mermaidGraph: string;
    filesToCreate: Array<{ path: string; description: string; language: string }>;
}

export interface TaskCompletedPayload {
    taskId: string;
    runId: string;
    success: boolean;
    summary: string;
}

export interface TaskCreatedPayload {
    projectId: string;
    task: any; // Using any for now, ideally strictly typed DTO
}

export interface TaskUpdatedPayload {
    projectId: string;
    taskId: string;
    task: any;
}

export interface TaskDeletedPayload {
    projectId: string;
    taskId: string;
}
