import { Controller, Post, Param, Body, Get } from '@nestjs/common';
import { AgentService } from '../agent/agent.service';
import { PrismaService } from '../prisma/prisma.service';
import { ApprovalActionDTO } from '@dev-forge/shared';

@Controller('approval')
export class ApprovalController {
    constructor(
        private readonly agentService: AgentService,
        private readonly prisma: PrismaService,
    ) { }

    /**
     * Get the spec awaiting approval for a task.
     */
    @Get(':taskId')
    async getApprovalSpec(@Param('taskId') taskId: string) {
        const spec = await this.prisma.spec.findUnique({
            where: { taskId },
            include: { task: true },
        });

        if (!spec) {
            return { status: 'no_spec', message: 'No spec generated yet for this task' };
        }

        return {
            status: spec.approved ? 'approved' : 'pending',
            spec,
        };
    }

    /**
     * Approve or reject a task's spec.
     * This resumes the LangGraph checkpoint.
     */
    @Post(':taskId')
    async processApproval(
        @Param('taskId') taskId: string,
        @Body() dto: ApprovalActionDTO,
    ) {
        const isApproved = dto.action === 'approve';

        await this.agentService.resumeAfterApproval(
            taskId,
            isApproved,
            dto.feedback,
            undefined, // specificFeedback
            dto.specUpdates,
        );

        return {
            message: isApproved
                ? 'Spec approved. Coder agent started.'
                : 'Spec rejected. Architect will revise.',
            action: dto.action,
        };
    }
}
