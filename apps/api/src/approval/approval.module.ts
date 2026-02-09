import { Module } from '@nestjs/common';
import { ApprovalController } from './approval.controller';
import { AgentModule } from '../agent/agent.module';

@Module({
    imports: [AgentModule],
    controllers: [ApprovalController],
})
export class ApprovalModule { }
