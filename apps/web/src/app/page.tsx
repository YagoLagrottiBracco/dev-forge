'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Bot, FolderKanban, Zap, Activity, ArrowRight, AlertCircle } from 'lucide-react';
import { useSettings } from '@/context/settings-context';

export default function DashboardPage() {
    const [projects, setProjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const { hasValidKeys } = useSettings();

    useEffect(() => {
        api.projects.list().then(setProjects).finally(() => setLoading(false));
    }, []);

    const totalTasks = projects.reduce((sum, p) => sum + (p._count?.tasks || 0), 0);

    return (
        <div className="space-y-8 animate-slide-up-fade">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
                <p className="text-[var(--muted-foreground)] mt-1.5">
                    Overview of your AI development factory
                </p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <StatCard
                    icon={FolderKanban}
                    label="Projects"
                    value={projects.length}
                    color="from-purple-500 to-violet-600"
                    glowColor="rgba(139,92,246,0.15)"
                />
                <StatCard
                    icon={Zap}
                    label="Total Tasks"
                    value={totalTasks}
                    color="from-blue-500 to-cyan-500"
                    glowColor="rgba(59,130,246,0.15)"
                />
                <StatCard
                    icon={Bot}
                    label="Active Agents"
                    value={0}
                    color="from-amber-500 to-orange-500"
                    glowColor="rgba(245,158,11,0.15)"
                />
                <StatCard
                    icon={Activity}
                    label="Completed Today"
                    value={0}
                    color="from-emerald-500 to-green-500"
                    glowColor="rgba(34,197,94,0.15)"
                />
            </div>

            {/* Recent Projects */}
            <div>
                <div className="flex items-center justify-between mb-5">
                    <h2 className="text-xl font-semibold">Recent Projects</h2>
                    <Link
                        href="/projects"
                        className="text-sm text-[var(--accent)] hover:text-[var(--accent)]/80 flex items-center gap-1.5 transition-colors"
                    >
                        View all <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="h-36 skeleton-shimmer" />
                        ))}
                    </div>
                ) : projects.length === 0 ? (
                    <div className="text-center py-20 glass rounded-2xl">
                        <FolderKanban className="w-14 h-14 mx-auto mb-4 text-[var(--muted-foreground)]/30" />
                        <h3 className="text-lg font-medium mb-2">No projects yet</h3>
                        <p className="text-[var(--muted-foreground)] mb-5 text-sm">
                            Create your first project to start using AI agents
                        </p>
                        <Link
                            href={hasValidKeys ? "/projects" : "/settings/integrations"}
                            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-medium transition-all duration-200 ${hasValidKeys
                                ? 'bg-[var(--primary)] hover:shadow-[0_0_20px_rgba(139,92,246,0.25)]'
                                : 'bg-[var(--muted-foreground)] opacity-70 hover:opacity-100'
                                }`}
                        >
                            {hasValidKeys ? <><Zap className="w-4 h-4" /> Create Project</> : <><AlertCircle className="w-4 h-4" /> Configure Keys</>}
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {projects.slice(0, 6).map((project) => (
                            <Link
                                key={project.id}
                                href={`/projects/${project.id}`}
                                className="glass rounded-2xl p-5 hover:border-[var(--accent)]/30 transition-all duration-300 group hover:shadow-lg hover:shadow-black/20"
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <h3 className="font-semibold group-hover:text-[var(--accent)] transition-colors">
                                        {project.name}
                                    </h3>
                                    <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
                                        {project._count?.tasks || 0} tasks
                                    </span>
                                </div>
                                <p className="text-xs text-[var(--muted-foreground)] truncate font-mono">
                                    {project.pathToLocalRepo}
                                </p>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function StatCard({
    icon: Icon,
    label,
    value,
    color,
    glowColor,
}: {
    icon: any;
    label: string;
    value: number;
    color: string;
    glowColor: string;
}) {
    return (
        <div className="glass rounded-2xl p-5 flex items-center gap-4 group hover:shadow-lg hover:shadow-black/20 transition-all duration-300">
            <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${color} flex items-center justify-center shadow-lg transition-all duration-300 group-hover:scale-105`}
                style={{ boxShadow: `0 8px 20px ${glowColor}` }}
            >
                <Icon className="w-6 h-6 text-white" />
            </div>
            <div>
                <p className="text-2xl font-bold tracking-tight">{value}</p>
                <p className="text-xs text-[var(--muted-foreground)]">{label}</p>
            </div>
        </div>
    );
}
