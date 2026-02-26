'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, Coins, Receipt, ArrowUpRight, BarChart3, Database } from 'lucide-react';
import Link from 'next/link';

export default function UsageSettingsPage() {
    const [loading, setLoading] = useState(true);
    const [metrics, setMetrics] = useState<any>(null);

    useEffect(() => {
        loadMetrics();
    }, []);

    const loadMetrics = async () => {
        try {
            const data = await api.projects.getUsageMetrics();
            setMetrics(data);
        } catch (error) {
            toast.error('Failed to load usage metrics');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--muted-foreground)]" />
            </div>
        );
    }

    if (!metrics) return null;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">Usage & Costs</h1>
                <p className="text-[var(--muted-foreground)] mt-1">Track your AI model token usage and estimated costs across all projects.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
                <Card className="p-6 bg-gradient-to-br from-indigo-500/10 via-[var(--card)] to-[var(--card)] border-indigo-500/20">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-indigo-500/20 text-indigo-400 rounded-xl">
                            <Receipt className="w-6 h-6" />
                        </div>
                    </div>
                    <div>
                        <p className="text-sm font-medium text-[var(--muted-foreground)]">Estimated Total Cost</p>
                        <h2 className="text-4xl font-bold tracking-tight mt-1 text-indigo-400">
                            ${metrics.totalCost.toFixed(4)}
                        </h2>
                    </div>
                </Card>

                <Card className="p-6 bg-gradient-to-br from-emerald-500/10 via-[var(--card)] to-[var(--card)] border-emerald-500/20">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-xl">
                            <Database className="w-6 h-6" />
                        </div>
                    </div>
                    <div>
                        <p className="text-sm font-medium text-[var(--muted-foreground)]">Total Tokens Used</p>
                        <h2 className="text-4xl font-bold tracking-tight mt-1 text-emerald-400">
                            {metrics.totalTokens.toLocaleString()}
                        </h2>
                    </div>
                </Card>
            </div>

            <div className="mt-8">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-[var(--muted-foreground)]" />
                    Cost by Project
                </h3>

                {metrics.projects.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-[var(--border)] rounded-xl text-[var(--muted-foreground)]">
                        No AI usage recorded yet.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {metrics.projects.map((proj: any) => (
                            <Link key={proj.id} href={`/projects/${proj.id}`}>
                                <Card className="p-4 hover:border-[var(--accent)] transition-colors group cursor-pointer bg-[var(--surface-elevated)]">
                                    <div className="flex flex-col gap-2">
                                        <div className="flex items-start justify-between">
                                            <h4 className="font-medium truncate flex-1 group-hover:text-[var(--accent)] transition-colors">
                                                {proj.name}
                                            </h4>
                                            <ArrowUpRight className="w-4 h-4 text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100 transition-opacity" />
                                        </div>
                                        <div className="flex items-center justify-between text-sm mt-2">
                                            <span className="text-[var(--muted-foreground)]">{proj.tokens.toLocaleString()} tokens</span>
                                            <span className="font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                                                ${proj.cost.toFixed(4)}
                                            </span>
                                        </div>
                                    </div>
                                </Card>
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            <div className="mt-8">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <Coins className="w-5 h-5 text-[var(--muted-foreground)]" />
                    Recent AI Tasks
                </h3>

                <Card className="overflow-hidden border border-[var(--border)] bg-[var(--card)]">
                    <div className="divide-y divide-[var(--border)]">
                        {metrics.recentTasks.map((task: any) => (
                            <div key={task.id} className="p-4 flex items-center justify-between hover:bg-[var(--muted)]/50 transition-colors">
                                <div className="flex flex-col gap-1 min-w-0 flex-1 mr-4">
                                    <h4 className="font-medium text-sm text-[var(--foreground)] truncate">{task.title}</h4>
                                    <span className="text-xs text-[var(--muted-foreground)] truncate">
                                        Project: {task.project?.name || 'Unknown'}
                                    </span>
                                </div>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                    <span className="text-sm font-mono text-emerald-400">
                                        +${(task.estimatedCost || 0).toFixed(4)}
                                    </span>
                                    <span className="text-xs text-[var(--muted-foreground)]">
                                        {((task.promptTokens || 0) + (task.completionTokens || 0)).toLocaleString()} tokens
                                    </span>
                                </div>
                            </div>
                        ))}
                        {metrics.recentTasks.length === 0 && (
                            <div className="p-8 text-center text-sm text-[var(--muted-foreground)]">
                                No recent tasks with AI cost found.
                            </div>
                        )}
                    </div>
                </Card>
            </div>
        </div>
    );
}
