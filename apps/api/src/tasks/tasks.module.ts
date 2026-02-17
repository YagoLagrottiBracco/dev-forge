import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { EventsGatewayModule } from '../gateway/events-gateway.module';

@Module({
    imports: [
        BullModule.registerQueue({ name: 'agent-tasks' }),
        EventsGatewayModule,
    ],
    controllers: [TasksController],
    providers: [TasksService],
    exports: [TasksService],
})
export class TasksModule { }
