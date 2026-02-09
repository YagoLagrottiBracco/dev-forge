import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { AgentProcessor } from './agent.processor';
import { AgentModule } from '../agent/agent.module';

@Module({
    imports: [
        BullModule.registerQueue({
            name: 'agent-tasks',
        }),
        AgentModule,
    ],
    providers: [AgentProcessor],
    exports: [BullModule],
})
export class QueueModule { }
