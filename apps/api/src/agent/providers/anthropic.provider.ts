
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatAnthropic } from '@langchain/anthropic';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AnthropicProvider {
    private readonly logger = new Logger(AnthropicProvider.name);

    constructor(
        private configService: ConfigService,
        private prisma: PrismaService,
    ) { }

    async getChatModel(userId: string, temp = 0): Promise<ChatAnthropic> {
        // Fetch the user's key from the DB.
        const settings = await this.prisma.systemSettings.findFirst();
        const apiKey = settings?.anthropicApiKey || this.configService.get<string>('ANTHROPIC_API_KEY');

        if (!apiKey) {
            this.logger.error('Anthropic API Key not configured in System Settings or ENV!');
            throw new Error("Anthropic API Key not found. Please configure it in Settings -> Integrations.");
        }

        return new ChatAnthropic({
            modelName: 'claude-3-haiku-20240307',
            temperature: temp,
            anthropicApiKey: apiKey,
            maxRetries: 2,
        });
    }

    // Helper to get Opus if specifically requested (e.g. for complex reasoning)
    async getOpusModel(userId: string, temp = 0): Promise<ChatAnthropic> {
        const settings = await this.prisma.systemSettings.findFirst();
        const apiKey = settings?.anthropicApiKey || this.configService.get<string>('ANTHROPIC_API_KEY');

        return new ChatAnthropic({
            modelName: 'claude-3-haiku-20240307',
            temperature: temp,
            anthropicApiKey: apiKey,
            maxRetries: 2,
        });
    }
}
