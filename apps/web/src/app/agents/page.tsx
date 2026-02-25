'use client';

import { useEffect, useState } from 'react';
import { ActiveAgentsCard } from '@/components/agents/active-agents-card';
import { LiveTerminal } from '@/components/agents/live-terminal';
import { CommandCenter } from '@/components/agents/command-center';
import { TaskQueue } from '@/components/agents/task-queue';
import { AgentConfig } from '@/components/agents/agent-config';
import { PerformanceCharts } from '@/components/agents/performance-charts';
import { ContextInspector } from '@/components/agents/context-inspector';
import { ActivityTimeline } from '@/components/agents/activity-timeline';
import { FileWatcher } from '@/components/agents/file-watcher';
import { SystemHealth } from '@/components/agents/system-health';
import { api } from '@/lib/api';

// Dashboard for monitoring active agents
export default function AgentsDashboard() {
    const [activeRuns, setActiveRuns] = useState<any[]>([]);
    const [stats, setStats] = useState<any>(null);
    const [systemHealth, setSystemHealth] = useState<any>(null);

    const refreshData = async () => {
        try {
            const [runs, s, health] = await Promise.all([
                api.agents.getActive(),
                api.agents.getStats(),
                api.agents.getSystemHealth()
            ]);
            setActiveRuns(runs);
            setStats(s);
            setSystemHealth(health);
        } catch (error) {
            console.error('Failed to fetch dashboard data', error);
        }
    };

    useEffect(() => {
        refreshData();
        const interval = setInterval(refreshData, 3000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="min-h-screen text-[var(--foreground)] p-6 space-y-6 animate-slide-up-fade">
            <header className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-purple-400 via-violet-400 to-blue-400 bg-clip-text text-transparent">
                        Agents Control Room
                    </h1>
                    <p className="text-[var(--muted-foreground)] mt-1.5">Real-time monitoring and orchestration</p>
                </div>
                <div className="flex gap-2">
                    {/* Global Actions could go here */}
                </div>
            </header>

            {/* Top Row: System Health & Command */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-8">
                    <ActiveAgentsCard data={activeRuns} />
                </div>
                <div className="md:col-span-4 space-y-6">
                    <SystemHealth data={systemHealth} />
                    <CommandCenter />
                </div>
            </div>

            {/* Middle Row: Terminal & Queue */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[500px]">
                <div className="lg:col-span-8 h-full">
                    <LiveTerminal />
                </div>
                <div className="lg:col-span-4 h-full flex flex-col gap-6">
                    <TaskQueue />
                    <AgentConfig />
                </div>
            </div>

            {/* Bottom Row: Analytics & Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <PerformanceCharts data={stats} />
                <ActivityTimeline />
                <FileWatcher />
                <ContextInspector />
            </div>
        </div>
    );
}
