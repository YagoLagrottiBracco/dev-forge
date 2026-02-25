import { Controller, Post, Body, Get, Req, RawBodyRequest, Put, Headers, BadRequestException } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { FastifyRequest } from 'fastify';

@Controller('payment')
export class PaymentController {
    constructor(private readonly paymentService: PaymentService) { }

    @Get('settings')
    async getSettings() {
        return this.paymentService.getSettings();
    }

    @Put('settings')
    async updateSettings(@Body() data: any) {
        return this.paymentService.updateSettings(data);
    }

    @Post('settings/validate-keys')
    async validateKeys(@Body() data: { openaiApiKey?: string; anthropicApiKey?: string }) {
        let { openaiApiKey, anthropicApiKey } = data;

        // If keys aren't provided in body, try to fetch current settings
        if (!openaiApiKey && !anthropicApiKey) {
            const settings = await this.paymentService.getSettings();
            if (settings) {
                openaiApiKey = settings.openaiApiKey || undefined;
                anthropicApiKey = settings.anthropicApiKey || undefined;
            }
        }

        return this.paymentService.validateKeys(openaiApiKey, anthropicApiKey);
    }

    @Post('checkout')
    async createCheckoutSession(@Body() body: { priceId: string, isOneTime?: boolean }) {
        return this.paymentService.createCheckoutSession(body.priceId, body.isOneTime);
    }

    @Post('portal')
    createPortalSession() {
        return this.paymentService.createPortalSession();
    }

    @Post('webhook')
    async handleWebhook(@Headers('stripe-signature') signature: string, @Req() req: FastifyRequest) {
        if (!signature) throw new BadRequestException('Missing stripe-signature header');

        const rawBody = (req as any).rawBody;
        if (!rawBody) {
            throw new BadRequestException('Raw body not found');
        }
        return this.paymentService.handleWebhook(signature, rawBody);
    }
}
