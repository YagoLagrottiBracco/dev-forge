import { Module } from '@nestjs/common';
import { AgentService } from './agent.service';
import { AgentsController } from './agents.controller';
import { ArchitectNode } from './nodes/architect.node';
import { CoderNode } from './nodes/coder.node';
import { QAVisionNode } from './nodes/qa-vision.node';
import { FileSystemTool } from './tools/filesystem.tool';
import { GitTool } from './tools/git.tool';
import { CommandTool } from './tools/command.tool';
import { CodebaseSearchTool } from './tools/codebase-search.tool';
import { OllamaConfigService } from '../config/ollama.config';
import { LLMProviderService } from '../config/llm-provider.service';
import { EventsGatewayModule } from '../gateway/events-gateway.module';
import { VectorStoreModule } from '../vector-store/vector-store.module';
import { PaymentModule } from '../payment/payment.module';
import { ConfigModule } from '@nestjs/config';
import { NotificationModule } from '../notification/notification.module';

import { SecurityNode } from './nodes/security.node';
import { MemoryModule } from './memory/memory.module';

@Module({
    imports: [EventsGatewayModule, VectorStoreModule, ConfigModule, MemoryModule, PaymentModule, NotificationModule],
    controllers: [AgentsController],
    providers: [
        AgentService,
        ArchitectNode,
        CoderNode,
        QAVisionNode,
        SecurityNode,
        FileSystemTool,
        GitTool,
        CommandTool,
        CodebaseSearchTool,
        OllamaConfigService,
        LLMProviderService,
    ],
    exports: [AgentService],
})
export class AgentModule { }
