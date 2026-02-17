import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export class SlackProvider {
    private readonly logger = new Logger(SlackProvider.name);
    private readonly webhookUrl: string;

    constructor(private configHelper: (key: string) => string | undefined) {
        this.webhookUrl = this.configHelper('SLACK_WEBHOOK_URL') || '';
    }

    async send(message: any) {
        if (!this.webhookUrl) {
            this.logger.warn('Slack Webhook URL not configured');
            return;
        }

        try {
            const payload = {
                blocks: [
                    {
                        type: "header",
                        text: {
                            type: "plain_text",
                            text: message.title,
                            emoji: true
                        }
                    },
                    {
                        type: "section",
                        text: {
                            type: "mrkdwn",
                            text: message.message
                        }
                    },
                    {
                        type: "context",
                        elements: [
                            {
                                type: "mrkdwn",
                                text: `Type: ${message.type.toUpperCase()}`
                            }
                        ]
                    }
                ]
            };

            await fetch(this.webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            this.logger.log(`Notification sent to Slack`);
        } catch (error) {
            this.logger.error(`Failed to send Slack notification: ${error.message}`);
        }
    }
}
