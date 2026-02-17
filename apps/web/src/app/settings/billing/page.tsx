'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Check, Zap, Rocket, Shield, CreditCard, LayoutDashboard } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function BillingPage() {
    const [settings, setSettings] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.payment.getSettings()
            .then(setSettings)
            .catch(() => toast.error('Failed to load billing settings'))
            .finally(() => setLoading(false));
    }, []);

    const handleSubscribe = async (priceId: string, isOneTime = false) => {
        try {
            setLoading(true);
            const { url } = await api.payment.createCheckoutSession(priceId, isOneTime);
            if (url) window.location.href = url;
        } catch (error) {
            console.error(error);
            setLoading(false);
            toast.error('Failed to start checkout');
        }
    };

    const handlePortal = async () => {
        try {
            setLoading(true);
            const { url } = await api.payment.createPortalSession();
            if (url) window.location.href = url;
        } catch (error) {
            console.error(error);
            setLoading(false);
            toast.error('Failed to open billing portal');
        }
    };

    // Placeholder Price IDs - Replace with real Stripe IDs in production
    const PLANS = {
        FREELANCER: 'price_freelancer_29',
        STUDIO: 'price_studio_59',
        CREDITS_10: 'price_10_credits',
        CREDITS_50: 'price_50_credits',
    };

    if (loading) return <div className="p-10 animate-pulse text-[var(--muted-foreground)]">Loading billing info...</div>;

    return (
        <div className="p-8 space-y-8 animate-fade-in max-w-6xl mx-auto">
            <header>
                <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
                    Billing & Plans
                </h1>
                <p className="text-[var(--muted-foreground)] mt-2">
                    Manage your subscription and usage credits.
                </p>
            </header>

            {/* Current Status */}
            <div className="grid gap-6 md:grid-cols-3">
                <Card className="p-6 bg-[var(--card)] border-[var(--border)] relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                        <CreditCard className="w-24 h-24" />
                    </div>
                    <div className="relative z-10">
                        <h3 className="text-sm font-medium text-[var(--muted-foreground)]">Current Plan</h3>
                        <div className="mt-2 text-2xl font-bold capitalize">{settings?.plan || 'Free'}</div>
                        <div className="mt-1 text-xs text-[var(--muted-foreground)] flex items-center gap-1">
                            {settings?.subscriptionStatus === 'active' ? (
                                <span className="text-emerald-400 flex items-center gap-1">
                                    <Check className="w-3 h-3" /> Active
                                </span>
                            ) : (
                                <span>No active subscription</span>
                            )}
                        </div>
                    </div>
                </Card>

                <Card className="p-6 bg-[var(--card)] border-[var(--border)] relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                        <Zap className="w-24 h-24" />
                    </div>
                    <div className="relative z-10">
                        <h3 className="text-sm font-medium text-[var(--muted-foreground)]">Available Runs</h3>
                        <div className="mt-2 text-2xl font-bold">
                            {settings?.plan !== 'free' ? 'Unlimited' : settings?.credits ?? 0}
                        </div>
                        <div className="mt-1 text-xs text-[var(--muted-foreground)]">
                            {settings?.plan !== 'free' ? 'Fair usage policy applies' : 'Credits remaining'}
                        </div>
                    </div>
                </Card>

                <Card className="p-6 bg-[var(--card)] border-[var(--border)] flex items-center justify-center">
                    {settings?.stripeCustomerId ? (
                        <Button variant="outline" onClick={handlePortal} disabled={loading} className="w-full h-full border-dashed">
                            Manage Billing & Invoices
                        </Button>
                    ) : (
                        <div className="text-center text-[var(--muted-foreground)] text-sm">
                            No billing history yet
                        </div>
                    )}
                </Card>
            </div>

            {/* Subscription Plans */}
            <h2 className="text-xl font-bold mt-8">Subscription Plans</h2>
            <div className="grid gap-6 md:grid-cols-3">
                {/* Free Tier */}
                <Card className="p-6 border-[var(--border)] bg-[var(--card)] flex flex-col">
                    <div className="mb-4">
                        <h3 className="font-bold text-lg">Hobby / Free</h3>
                        <div className="text-3xl font-bold mt-2">$0 <span className="text-sm font-normal text-[var(--muted-foreground)]">/mo</span></div>
                    </div>
                    <ul className="space-y-3 mb-8 flex-1 text-[var(--muted-foreground)]">
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-emerald-500" /> 10 Agent Runs (One-time)</li>
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-emerald-500" /> Basic Models (Llama 3 8B)</li>
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-emerald-500" /> Community Support</li>
                    </ul>
                    <Button disabled variant="outline" className="w-full opacity-50 cursor-not-allowed">Current Plan</Button>
                </Card>

                {/* Freelancer */}
                <Card className="p-6 border-[var(--primary)]/50 bg-[var(--primary)]/5 flex flex-col relative overflow-hidden">
                    <div className="absolute top-0 right-0 bg-[var(--primary)] text-[var(--primary-foreground)] text-xs px-2 py-1 rounded-bl-lg font-bold">
                        POPULAR
                    </div>
                    <div className="mb-4">
                        <h3 className="font-bold text-lg text-[var(--primary)]">Freelancer</h3>
                        <div className="text-3xl font-bold mt-2">$29 <span className="text-sm font-normal text-[var(--muted-foreground)]">/mo</span></div>
                    </div>
                    <ul className="space-y-3 mb-8 flex-1 text-[var(--muted-foreground)]">
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-[var(--primary)]" /> 50 Agent Runs / mo</li>
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-[var(--primary)]" /> Smarter Models (Llama 3 70B)</li>
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-[var(--primary)]" /> Priority Queue</li>
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-[var(--primary)]" /> Email Support</li>
                    </ul>
                    <Button
                        onClick={() => handleSubscribe(PLANS.FREELANCER)}
                        disabled={loading || settings?.plan === 'pro'}
                        className="w-full bg-[var(--primary)] text-white hover:bg-[var(--primary)]/90"
                    >
                        {settings?.plan === 'pro' ? 'Active' : 'Upgrade to Freelancer'}
                    </Button>
                </Card>

                {/* Studio */}
                <Card className="p-6 border-purple-500/50 bg-purple-500/5 flex flex-col">
                    <div className="mb-4">
                        <h3 className="font-bold text-lg text-purple-400">Studio</h3>
                        <div className="text-3xl font-bold mt-2">$59 <span className="text-sm font-normal text-[var(--muted-foreground)]">/mo</span></div>
                    </div>
                    <ul className="space-y-3 mb-8 flex-1 text-[var(--muted-foreground)]">
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-purple-400" /> 150 Agent Runs / mo</li>
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-purple-400" /> Team Collaboration (5 Seats)</li>
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-purple-400" /> Vision & Large Context Models</li>
                        <li className="flex gap-2 text-sm"><Check className="w-4 h-4 text-purple-400" /> API Access</li>
                    </ul>
                    <Button
                        onClick={() => handleSubscribe(PLANS.STUDIO)}
                        disabled={loading || settings?.plan === 'agency'}
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                    >
                        {settings?.plan === 'agency' ? 'Active' : 'Upgrade to Studio'}
                    </Button>
                </Card>
            </div>

            {/* Credit Packs */}
            <h2 className="text-xl font-bold mt-8">Top-up Credits</h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                <Card className="p-4 border-[var(--border)] bg-[var(--card)] hover:border-[var(--accent)] transition-colors cursor-pointer group" onClick={() => handleSubscribe(PLANS.CREDITS_10, true)}>
                    <div className="flex justify-between items-start mb-2">
                        <div className="p-2 rounded-lg bg-[var(--muted)] group-hover:bg-[var(--primary)]/20 transition-colors">
                            <Zap className="w-5 h-5 group-hover:text-[var(--primary)]" />
                        </div>
                        <span className="font-bold text-lg">$10</span>
                    </div>
                    <div className="font-bold">10 Agent Runs</div>
                    <div className="text-xs text-[var(--muted-foreground)]">One-time purchase</div>
                </Card>

                <Card className="p-4 border-[var(--border)] bg-[var(--card)] hover:border-[var(--accent)] transition-colors cursor-pointer group" onClick={() => handleSubscribe(PLANS.CREDITS_50, true)}>
                    <div className="flex justify-between items-start mb-2">
                        <div className="p-2 rounded-lg bg-[var(--muted)] group-hover:bg-[var(--primary)]/20 transition-colors">
                            <Zap className="w-5 h-5 group-hover:text-[var(--primary)]" />
                        </div>
                        <span className="font-bold text-lg">$40</span>
                    </div>
                    <div className="font-bold">50 Agent Runs</div>
                    <div className="text-xs text-[var(--muted-foreground)]">Best Value (Save 20%)</div>
                </Card>
            </div>
        </div>
    );
}
