import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from './prisma/prisma.module';
import { ProjectsModule } from './projects/projects.module';
import { TasksModule } from './tasks/tasks.module';
import { AgentModule } from './agent/agent.module';
import { ApprovalModule } from './approval/approval.module';
import { QueueModule } from './queue/queue.module';
import { EventsGatewayModule } from './gateway/events-gateway.module';
import { VectorStoreModule } from './vector-store/vector-store.module';
import { PaymentModule } from './payment/payment.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';

@Module({
    imports: [
        // Global config from .env
        ConfigModule.forRoot({
            isGlobal: true,
            envFilePath: '../../.env',
        }),

        // BullMQ (Redis queues)
        BullModule.forRoot({
            connection: {
                host: process.env.REDIS_HOST || 'localhost',
                port: parseInt(process.env.REDIS_PORT || '6379', 10),
            },
        }),

        // Core modules
        PrismaModule,
        ProjectsModule,
        TasksModule,
        AgentModule,
        ApprovalModule,
        QueueModule,
        EventsGatewayModule,
        QueueModule,
        EventsGatewayModule,
        VectorStoreModule,
        PaymentModule,
        AuthModule,
        UsersModule,
    ],
})
export class AppModule { }
