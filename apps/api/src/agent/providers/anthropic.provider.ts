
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

    async getChatModel(userId: string, temp = 0, callbacks?: any[]): Promise<ChatAnthropic> {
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
            streaming: !!callbacks?.length,
            callbacks: callbacks,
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

    /**
     * Calculates the cost based on Anthropic models and saves it directly to the Database using Prisma increments.
     */
    async calculateAndSaveUsage(taskId: string, usage_metadata: any, modelName: string = 'claude-3-haiku-20240307') {
        if (!usage_metadata) return;

        const { input_tokens, output_tokens } = usage_metadata;

        // USD Pricing per 1M tokens
        let inputPricePerM = 0.25;
        let outputPricePerM = 1.25;

        if (modelName.includes('opus')) {
            inputPricePerM = 15.00;
            outputPricePerM = 75.00;
        } else if (modelName.includes('sonnet')) {
            inputPricePerM = 3.00;
            outputPricePerM = 15.00;
        }

        const cost = (input_tokens / 1000000) * inputPricePerM + (output_tokens / 1000000) * outputPricePerM;

        try {
            await this.prisma.$executeRaw`
                UPDATE tasks SET 
                    prompt_tokens = prompt_tokens + ${input_tokens},
                    completion_tokens = completion_tokens + ${output_tokens},
                    estimated_cost = estimated_cost + ${cost}
                WHERE id = ${taskId}
            `;

            await this.prisma.$executeRaw`
                UPDATE agent_runs SET 
                    prompt_tokens = prompt_tokens + ${input_tokens},
                    completion_tokens = completion_tokens + ${output_tokens},
                    estimated_cost = estimated_cost + ${cost}
                WHERE task_id = ${taskId} AND finished_at IS NULL
            `;
        } catch (error) {
            this.logger.error(`Failed to save token usage for Task ${taskId}: ${error}`);
        }
    }
}
