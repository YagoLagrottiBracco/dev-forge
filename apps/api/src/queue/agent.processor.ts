import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { AgentService } from '../agent/agent.service';

export interface AgentJobData {
    taskId: string;
    projectId: string;
}

/**
 * BullMQ processor that picks up agent tasks from the queue
 * and starts the LangGraph agent flow.
 */
@Processor('agent-tasks', {
    concurrency: 3, // Max 3 concurrent agent runs
})
export class AgentProcessor extends WorkerHost {
    private readonly logger = new Logger(AgentProcessor.name);

    constructor(private readonly agentService: AgentService) {
        super();
    }

    async process(job: Job<AgentJobData>): Promise<string> {
        const { taskId } = job.data;
        this.logger.log(`Processing agent job for task: ${taskId}`);

        try {
            const threadId = await this.agentService.startAgentRun(taskId);
            this.logger.log(`Agent run started with thread: ${threadId}`);
            return threadId;
        } catch (error) {
            this.logger.error(`Agent job failed for task ${taskId}: ${error}`);
            throw error;
        }
    }
}
