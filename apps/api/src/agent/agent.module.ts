import { Module } from '@nestjs/common';
import { AgentService } from './agent.service';
import { ArchitectNode } from './nodes/architect.node';
import { CoderNode } from './nodes/coder.node';
import { QAVisionNode } from './nodes/qa-vision.node';
import { FileSystemTool } from './tools/filesystem.tool';
import { GitTool } from './tools/git.tool';
import { OllamaConfigService } from '../config/ollama.config';
import { LLMProviderService } from '../config/llm-provider.service';
import { EventsGatewayModule } from '../gateway/events-gateway.module';

@Module({
    imports: [EventsGatewayModule],
    providers: [
        AgentService,
        ArchitectNode,
        CoderNode,
        QAVisionNode,
        FileSystemTool,
        GitTool,
        OllamaConfigService,
        LLMProviderService,
    ],
    exports: [AgentService],
})
export class AgentModule { }
