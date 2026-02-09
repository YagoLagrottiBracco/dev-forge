'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Bot, FolderKanban, Zap, Activity, ArrowRight } from 'lucide-react';

export default function DashboardPage() {
    const [projects, setProjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.projects.list().then(setProjects).finally(() => setLoading(false));
    }, []);

    const totalTasks = projects.reduce((sum, p) => sum + (p._count?.tasks || 0), 0);

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
                <p className="text-[var(--muted-foreground)] mt-1">
                    Overview of your AI development factory
                </p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    icon={FolderKanban}
                    label="Projects"
                    value={projects.length}
                    color="from-purple-500 to-purple-700"
                />
                <StatCard
                    icon={Zap}
                    label="Total Tasks"
                    value={totalTasks}
                    color="from-blue-500 to-blue-700"
                />
                <StatCard
                    icon={Bot}
                    label="Active Agents"
                    value={0}
                    color="from-amber-500 to-amber-700"
                />
                <StatCard
                    icon={Activity}
                    label="Completed Today"
                    value={0}
                    color="from-green-500 to-green-700"
                />
            </div>

            {/* Recent Projects */}
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold">Recent Projects</h2>
                    <Link
                        href="/projects"
                        className="text-sm text-[var(--accent)] hover:underline flex items-center gap-1"
                    >
                        View all <ArrowRight className="w-3 h-3" />
                    </Link>
                </div>

                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="h-32 rounded-xl bg-[var(--muted)] animate-pulse" />
                        ))}
                    </div>
                ) : projects.length === 0 ? (
                    <div className="text-center py-16 glass rounded-xl">
                        <FolderKanban className="w-12 h-12 mx-auto mb-4 text-[var(--muted-foreground)]" />
                        <h3 className="text-lg font-medium mb-2">No projects yet</h3>
                        <p className="text-[var(--muted-foreground)] mb-4">
                            Create your first project to start using AI agents
                        </p>
                        <Link
                            href="/projects"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--primary)] text-white hover:opacity-90 transition-opacity"
                        >
                            <Zap className="w-4 h-4" /> Create Project
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {projects.slice(0, 6).map((project) => (
                            <Link
                                key={project.id}
                                href={`/projects/${project.id}`}
                                className="glass rounded-xl p-5 hover:border-[var(--accent)]/40 transition-all group"
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <h3 className="font-semibold group-hover:text-[var(--accent)] transition-colors">
                                        {project.name}
                                    </h3>
                                    <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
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
}: {
    icon: any;
    label: string;
    value: number;
    color: string;
}) {
    return (
        <div className="glass rounded-xl p-5 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center`}>
                <Icon className="w-6 h-6 text-white" />
            </div>
            <div>
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs text-[var(--muted-foreground)]">{label}</p>
            </div>
        </div>
    );
}
