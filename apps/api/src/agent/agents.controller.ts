import { Controller, Get, Post, Put, Body, Param, HttpException, HttpStatus } from '@nestjs/common';
import { AgentService, SystemHealth, AgentStats } from './agent.service';
import { AgentConfig } from '@prisma/client';

@Controller('agents')
export class AgentsController {
    constructor(private readonly agentService: AgentService) { }

    @Get('active')
    async getActiveRuns() {
        return this.agentService.getActiveRuns();
    }

    @Get('stats')
    async getStats(): Promise<AgentStats> {
        return this.agentService.getAgentStats();
    }

    @Get('system-health')
    async getSystemHealth(): Promise<SystemHealth> {
        return this.agentService.getSystemHealth();
    }

    @Post(':runId/stop')
    async stopAgentRun(@Param('runId') runId: string) {
        try {
            await this.agentService.stopAgentRun(runId);
            return { message: 'Agent run stopped successfully' };
        } catch (error) {
            throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
        }
    }

    @Put('config')
    async updateAgentConfig(@Body() body: { projectId: string; config: Partial<AgentConfig> }) {
        if (!body.projectId || !body.config) {
            throw new HttpException('Project ID and Config are required', HttpStatus.BAD_REQUEST);
        }
        return this.agentService.updateAgentConfig(body.projectId, body.config);
    }
}
