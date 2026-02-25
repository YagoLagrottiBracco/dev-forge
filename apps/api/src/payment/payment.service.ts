import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import Stripe from 'stripe';

@Injectable()
export class PaymentService {
    private stripe: Stripe | undefined;
    private readonly logger = new Logger(PaymentService.name);

    constructor(
        private configService: ConfigService,
        private prisma: PrismaService,
    ) {
        const apiKey = this.configService.get<string>('STRIPE_SECRET_KEY');
        if (apiKey) {
            this.stripe = new Stripe(apiKey, {
                apiVersion: '2024-06-20',
            } as any);
        } else {
            this.logger.error('STRIPE_SECRET_KEY not found. Payment features will be disabled.');
        }
    }

    async getSettings() {
        // Return first validation settings found (singleton for now, or per user later)
        // With User model, we should look up by user.
        // For now, assuming single user or we need to inject request.
        // We will just findFirst for now as per previous logic, but update to support fields.
        const settings = await this.prisma.systemSettings.findFirst({
            include: { user: true }
        });
        if (!settings) {
            // Create default if not exists (should be created on user register, but fallback here)
            // This logic is tricky if no user exists.
            // We assume auth is working, but PaymentService needs request context or userId.
            // For now, let's just return what's there.
            return null;
        }
        return settings;
    }

    async updateSettings(data: any) {
        const settings = await this.getSettings();
        if (!settings) return null;

        return this.prisma.systemSettings.update({
            where: { id: settings.id },
            data: {
                slackWebhookUrl: data.slackWebhookUrl,
                telegramBotToken: data.telegramBotToken,
                telegramChatId: data.telegramChatId,
                openaiApiKey: data.openaiApiKey,
                anthropicApiKey: data.anthropicApiKey,
                githubToken: data.githubToken,
            }
        });
    }

    async createCheckoutSession(priceId: string, isOneTime = false) {
        const settings = await this.getSettings();
        if (!settings) {
            throw new Error('Settings not found');
        }

        // Create customer if not exists
        let customerId = settings.stripeCustomerId;
        if (!customerId) {
            if (!this.stripe) throw new Error('Stripe not configured');
            const customer = await this.stripe.customers.create({
                metadata: { systemId: settings.id }
            });
            customerId = customer.id;
            await this.prisma.systemSettings.update({
                where: { id: settings.id },
                data: { stripeCustomerId: customerId }
            });
        }

        if (!this.stripe) throw new Error('Stripe not configured');

        const session = await this.stripe.checkout.sessions.create({
            mode: isOneTime ? 'payment' : 'subscription',
            customer: customerId,
            line_items: [
                {
                    price: priceId,
                    quantity: 1,
                },
            ],
            metadata: isOneTime
                ? { type: 'credits', price_id: priceId }
                : { type: 'subscription', price_id: priceId },
            success_url: `${this.configService.get('FRONTEND_URL')}/settings/billing?success=true`,
            cancel_url: `${this.configService.get('FRONTEND_URL')}/settings/billing?canceled=true`,
        });

        return { url: session.url };
    }

    async createPortalSession() {
        const settings = await this.getSettings();
        if (!settings || !settings.stripeCustomerId) {
            throw new Error('No customer ID found');
        }

        if (!this.stripe) throw new Error('Stripe not configured');

        const session = await this.stripe.billingPortal.sessions.create({
            customer: settings.stripeCustomerId,
            return_url: `${this.configService.get('FRONTEND_URL')}/settings/billing`,
        });

        return { url: session.url };
    }

    async handleWebhook(signature: string, payload: Buffer) {
        let event: Stripe.Event;

        if (!this.stripe) throw new Error('Stripe not configured');

        try {
            event = this.stripe.webhooks.constructEvent(
                payload,
                signature,
                this.configService.get('STRIPE_WEBHOOK_SECRET') || ''
            );
        } catch (err: any) {
            this.logger.error(`Webhook signature verification failed: ${err.message}`);
            throw new Error(`Webhook Error: ${err.message}`);
        }

        const data = event.data.object as any;

        if (event.type === 'checkout.session.completed') {
            const customerId = data.customer;

            // Handle one-time payment for credits
            if (data.mode === 'payment' && data.metadata?.type === 'credits') {
                const priceId = data.metadata.price_id;
                // Mock logic: 
                // price_10_credits -> 10
                // price_50_credits -> 50
                // Default fallback: 10
                const creditsToAdd = priceId.includes('50') ? 50 : 10;

                await this.prisma.systemSettings.updateMany({
                    where: { stripeCustomerId: customerId },
                    data: { credits: { increment: creditsToAdd } }
                });
                return { received: true };
            }

            // Handle new subscription
            const subscriptionId = data.subscription;
            let plan = 'free';
            let credits = 10;

            // Simple logic to map price to plan/credits
            // In production, use a lookup map or DB table
            // Freelancer ($29) -> 50 credits
            // Studio ($59) -> 150 credits
            // check session line items if possible, or metadata
            // For now, let's assume we pass plan in metadata from client or infer from price

            // We can't easily see price ID here without expanding line_items or checking metadata
            // Let's rely on metadata passed during creation if possible, OR just default for now.
            // BUT, strictly speaking for the demo:
            // If it's a subscription, we should check which one.

            // To make it robust without extra API calls, let's assume Freelancer for now 
            // or try to match price ID if available in data.
            // A better approach for the demo:
            // check `data.metadata.price_id` if we passed it (we didn't in subscribe mode yet).

            // LET'S FIX createCheckoutSession to pass price_id in metadata for subscriptions too.
            // For now, I'll update logic assuming we fix the metadata passing.
            const priceId = data.metadata?.price_id;

            if (priceId === 'price_studio_59') {
                plan = 'agency';
                credits = 150;
            } else {
                plan = 'pro'; // Default to Freelancer
                credits = 50;
            }

            await this.prisma.systemSettings.updateMany({
                where: { stripeCustomerId: customerId },
                data: {
                    subscriptionId: subscriptionId,
                    subscriptionStatus: 'active',
                    plan: plan,
                    credits: credits // Set initial monthly credits
                }
            });
        } else if (event.type === 'invoice.payment_succeeded') {
            // Handle monthly renewal - reset/add credits
            const subscriptionId = data.subscription;
            const customerId = data.customer;

            // Retrieve subscription to know the plan/price
            // For simplicity/performance in this demo, we might just re-apply based on current stored plan
            // Or better: check line items in invoice.
            const lines = data.lines?.data || [];
            const priceId = lines[0]?.price?.id;

            let creditsToAdd = 50; // Default Freelancer
            if (priceId === 'price_studio_59') creditsToAdd = 150;

            // Option A: Reset to monthly allowance? 
            // Option B: Add to existing? (Rollover)
            // User asked for "Existing quantity for each". Usually means standard SAAS reset.
            // Let's ADD for now to be generous (Rollover), or RESET?
            // "Unlimited não pode" -> Let's SET to the allowance to prevent accumulation exploit?
            // Let's Increment (Rollover) as it's friendlier, but reset makes more sense for "Limit".
            // I will SET it to the plan limit to enforce "X per month".
            // Actually, "Invoice Paid" usually means "Here is your new month".
            // Let's just set it to `creditsToAdd` (Non-rollover) or `increment`.
            // I'll choose SET to `creditsToAdd` to ensure they get their fresh batch.

            await this.prisma.systemSettings.updateMany({
                where: { stripeCustomerId: customerId },
                data: { credits: creditsToAdd }
            });

        } else if (event.type === 'customer.subscription.deleted') {
            const customerId = data.customer;
            await this.prisma.systemSettings.updateMany({
                where: { stripeCustomerId: customerId },
                data: {
                    subscriptionId: null,
                    subscriptionStatus: 'canceled',
                    plan: 'free',
                    credits: 10 // Reset to free limit
                }
            });
        }

        return { received: true };
    }

    async testOpenAiKey(apiKey: string): Promise<boolean> {
        try {
            const response = await fetch('https://api.openai.com/v1/models', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                },
            });
            return response.ok;
        } catch (error) {
            this.logger.error(`OpenAI validation failed: ${error}`);
            return false;
        }
    }

    async testAnthropicKey(apiKey: string): Promise<boolean> {
        try {
            const response = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST',
                headers: {
                    'x-api-key': apiKey,
                    'anthropic-version': '2023-06-01',
                    'content-type': 'application/json',
                },
                body: JSON.stringify({
                    model: 'claude-3-haiku-20240307',
                    max_tokens: 1,
                    messages: [{ role: 'user', content: 'Hi' }]
                }),
            });
            return response.ok;
        } catch (error) {
            this.logger.error(`Anthropic validation failed: ${error}`);
            return false;
        }
    }

    async validateKeys(openaiKey?: string, anthropicKey?: string) {
        let openaiValid = false;
        let anthropicValid = false;

        if (openaiKey) {
            openaiValid = await this.testOpenAiKey(openaiKey);
        }

        if (anthropicKey) {
            anthropicValid = await this.testAnthropicKey(anthropicKey);
        }

        return {
            openai: openaiKey ? (openaiValid ? 'valid' : 'invalid') : 'untested',
            anthropic: anthropicKey ? (anthropicValid ? 'valid' : 'invalid') : 'untested',
        };
    }

    async checkCredits() {
        const settings = await this.getSettings();
        if (!settings) return false;

        let requiredCredits = 3;
        if (settings.openaiApiKey && settings.anthropicApiKey) {
            requiredCredits = 1;
        } else if (settings.openaiApiKey || settings.anthropicApiKey) {
            requiredCredits = 2;
        }

        return settings.credits >= requiredCredits;
    }

    async deductCredit() {
        const settings = await this.getSettings();
        if (settings) {
            let deduction = 3;
            if (settings.openaiApiKey && settings.anthropicApiKey) {
                deduction = 1;
            } else if (settings.openaiApiKey || settings.anthropicApiKey) {
                deduction = 2;
            }

            if (settings.credits >= deduction) {
                await this.prisma.systemSettings.update({
                    where: { id: settings.id },
                    data: { credits: { decrement: deduction } }
                });
            }
        }
    }
}
