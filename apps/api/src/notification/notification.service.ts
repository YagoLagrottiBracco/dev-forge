import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

export interface NotificationPayload {
    title: string;
    message: string;
    type: 'info' | 'success' | 'error' | 'warning';
    metadata?: Record<string, any>;
}

import { SlackProvider } from './providers/slack.provider';
import { TelegramProvider } from './providers/telegram.provider';

@Injectable()
export class NotificationService {
    private readonly logger = new Logger(NotificationService.name);
    private readonly discordWebhookUrl: string;
    private readonly slackProvider: SlackProvider;
    private readonly telegramProvider: TelegramProvider;

    constructor(
        private configService: ConfigService,
        private prisma: PrismaService
    ) {
        this.discordWebhookUrl = this.configService.get<string>('DISCORD_WEBHOOK_URL') || '';

        // Initialize providers
        const configHelper = (key: string) => this.configService.get<string>(key);
        this.slackProvider = new SlackProvider(configHelper);
        this.telegramProvider = new TelegramProvider(configHelper);
    }

    async send(payload: NotificationPayload & { userId?: string }) {
        this.logger.log(`Sending notification: [${payload.type}] ${payload.title}`);

        const promises: Promise<any>[] = [];

        // Fetch user settings if userId is provided
        let slackUrl = '';
        let telegramToken = '';
        let telegramChatId = '';
        let discordUrl = this.discordWebhookUrl; // Default global if exists

        if (payload.userId) {
            const settings = await this.prisma.systemSettings.findUnique({ where: { userId: payload.userId } });
            if (settings) {
                slackUrl = settings.slackWebhookUrl || '';
                telegramToken = settings.telegramBotToken || '';
                telegramChatId = settings.telegramChatId || '';
            }
        }

        // Discord (Global or User? Current implementation uses global env)
        if (discordUrl) {
            promises.push(this.sendToDiscord(payload).catch(e => this.logger.error(`Discord failed: ${e.message}`)));
        }

        // Slack
        if (slackUrl) {
            // Create a provider instance on the fly or reuse? 
            // Provider expects a config helper.
            // Let's manually instantiate with fixed values or update provider to accept values in send()
            // For simplicity, let's update Provider to accept overrides OR just instantiate here.
            // Instantiating here is cheapest.
            const slackProvider = new SlackProvider((key) => key === 'SLACK_WEBHOOK_URL' ? slackUrl : undefined);
            promises.push(slackProvider.send(payload));
        } else if (!payload.userId) {
            // Fallback to global if no user-specific and we have global env
            promises.push(this.slackProvider.send(payload));
        }

        // Telegram
        if (telegramToken && telegramChatId) {
            const telegramProvider = new TelegramProvider((key) => {
                if (key === 'TELEGRAM_BOT_TOKEN') return telegramToken;
                if (key === 'TELEGRAM_CHAT_ID') return telegramChatId;
                return undefined;
            });
            promises.push(telegramProvider.send(payload));
        } else if (!payload.userId) {
            promises.push(this.telegramProvider.send(payload));
        }

        await Promise.allSettled(promises);
    }

    private async sendToDiscord(payload: NotificationPayload) {
        if (!this.discordWebhookUrl) return;

        const color = {
            info: 3447003, // Blue
            success: 5763719, // Green
            warning: 16776960, // Yellow
            error: 15548997, // Red
        }[payload.type];

        const body = {
            embeds: [{
                title: payload.title,
                description: payload.message,
                color: color,
                fields: payload.metadata ? Object.entries(payload.metadata).map(([k, v]) => ({
                    name: k,
                    value: String(v),
                    inline: true
                })) : [],
                timestamp: new Date().toISOString(),
                footer: { text: 'Dev-Forge Agent' }
            }]
        };

        const response = await fetch(this.discordWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            throw new Error(`Discord API responded with ${response.status}`);
        }
    }
}
