import { Logger } from '@nestjs/common';

export class TelegramProvider {
    private readonly logger = new Logger(TelegramProvider.name);
    private readonly botToken: string;
    private readonly chatId: string;

    constructor(private configHelper: (key: string) => string | undefined) {
        this.botToken = this.configHelper('TELEGRAM_BOT_TOKEN') || '';
        this.chatId = this.configHelper('TELEGRAM_CHAT_ID') || '';
    }

    async send(message: any) {
        if (!this.botToken || !this.chatId) {
            this.logger.warn('Telegram Bot Token or Chat ID not configured');
            return;
        }

        try {
            const text = `*${message.title}*\n\n${message.message}\n\n_Type: ${message.type}_`;
            const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`;

            await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chat_id: this.chatId,
                    text: text,
                    parse_mode: 'Markdown'
                }),
            });
            this.logger.log(`Notification sent to Telegram`);
        } catch (error) {
            this.logger.error(`Failed to send Telegram notification: ${error.message}`);
        }
    }
}
