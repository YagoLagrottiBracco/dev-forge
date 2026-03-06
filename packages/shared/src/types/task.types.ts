// ─── Task Types ───────────────────────────────────────────
import { AgentLogEntry } from './agent.types';


export enum TaskStatus {
    TODO = 'TODO',
    ARCHITECTING = 'ARCHITECTING',
    APPROVAL = 'APPROVAL',
    CODING = 'CODING',
    CODE_REVIEW = 'CODE_REVIEW',
    QA_GEN = 'QA_GEN',
    QA = 'QA',
    DONE = 'DONE',
}

export enum TaskPriority {
    LOW = 'LOW',
    MEDIUM = 'MEDIUM',
    HIGH = 'HIGH',
    CRITICAL = 'CRITICAL',
}

export interface ProjectDTO {
    id: string;
    name: string;
    pathToLocalRepo: string;
    gitDefaultBranch: string;
    maxConcurrentAgents: number;
    githubRepoUrl?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface CreateProjectDTO {
    name: string;
    pathToLocalRepo: string;
    gitDefaultBranch?: string;
    maxConcurrentAgents?: number;
    // GitHub integration (optional)
    createGithubRepo?: boolean;
    isPrivate?: boolean;
    generateReadme?: boolean;
    // Socket ID for progress feedback
    socketId?: string;
}

export interface TaskDTO {
    id: string;
    projectId: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    assignedBranch: string | null;
    createdAt: string;
    updatedAt: string;
    spec?: SpecDTO | null;
    agentRuns?: AgentRunDTO[];
}

export interface CreateTaskDTO {
    projectId: string;
    title: string;
    description: string;
    priority?: TaskPriority;
}

export interface UpdateTaskStatusDTO {
    status: TaskStatus;
}

export interface SpecDTO {
    id: string;
    taskId: string;
    mermaidGraph: string;
    technicalRequirements: Record<string, unknown>;
    filesToCreate: FileToCreate[];
    approved: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface FileToCreate {
    path: string;
    description: string;
    language: string;
}

export interface AgentRunDTO {
    id: string;
    taskId: string;
    status: AgentRunStatus;
    logs: AgentLogEntry[];
    stepsCompleted: number;
    startedAt: string;
    finishedAt: string | null;
}

export enum AgentRunStatus {
    RUNNING = 'RUNNING',
    WAITING_APPROVAL = 'WAITING_APPROVAL',
    WAITING_CODE_REVIEW = 'WAITING_CODE_REVIEW',
    COMPLETED = 'COMPLETED',
    FAILED = 'FAILED',
}

export interface ApprovalActionDTO {
    action: 'approve' | 'reject';
    feedback?: string;
    specUpdates?: {
        technicalRequirements?: Record<string, unknown>;
    };
}
