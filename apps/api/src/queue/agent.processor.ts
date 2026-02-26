import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { AgentService } from '../agent/agent.service';

export interface AgentJobData {
    taskId: string;
    projectId: string;
    action?: 'START' | 'RESUME';
    approved?: boolean;
    feedback?: string;
}

/**
 * BullMQ processor that picks up agent tasks from the queue
 * and starts the LangGraph agent flow.
 */
@Processor('agent-tasks', {
    concurrency: 1, // Max 1 concurrent agent run to prevent Git lock conflicts
})
export class AgentProcessor extends WorkerHost {
    private readonly logger = new Logger(AgentProcessor.name);

    constructor(private readonly agentService: AgentService) {
        super();
    }

    async process(job: Job<AgentJobData>): Promise<string> {
        const { taskId, action = 'START', approved, feedback } = job.data;
        this.logger.log(`Processing agent job for task: ${taskId} [${action}]`);

        try {
            if (action === 'RESUME') {
                if (approved === undefined) throw new Error('Resume action requires approved status');
                await this.agentService.resumeAfterApproval(taskId, approved, feedback);
                this.logger.log(`Agent run resumed for task: ${taskId}`);
                return `resumed-${taskId}`;
            } else {
                const threadId = await this.agentService.startAgentRun(taskId);
                this.logger.log(`Agent run started with thread: ${threadId}`);
                return threadId;
            }
        } catch (error) {
            this.logger.error(`Agent job failed for task ${taskId}: ${error}`);
            throw error;
        }
    }
}
