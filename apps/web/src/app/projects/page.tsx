'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
    FolderKanban,
    Plus,
    Trash2,
    ExternalLink,
    Settings2,
} from 'lucide-react';

export default function ProjectsPage() {
    const [projects, setProjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [newProject, setNewProject] = useState({ name: '', pathToLocalRepo: '' });

    const load = () => {
        api.projects.list().then(setProjects).finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, []);

    const handleCreate = async () => {
        if (!newProject.name || !newProject.pathToLocalRepo) return;
        await api.projects.create(newProject);
        setNewProject({ name: '', pathToLocalRepo: '' });
        setShowCreate(false);
        load();
    };

    const handleDelete = async (id: string) => {
        if (confirm('Delete this project and all its tasks?')) {
            await api.projects.delete(id);
            load();
        }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
                    <p className="text-[var(--muted-foreground)] mt-1">Manage your AI development projects</p>
                </div>
                <button
                    onClick={() => setShowCreate(true)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--primary)] text-white font-medium hover:opacity-90 transition-opacity"
                >
                    <Plus className="w-4 h-4" /> New Project
                </button>
            </div>

            {/* Create Modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="glass rounded-2xl p-6 w-full max-w-md mx-4 animate-fade-in">
                        <h2 className="text-xl font-semibold mb-4">Create New Project</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1.5">Project Name</label>
                                <input
                                    type="text"
                                    value={newProject.name}
                                    onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                                    placeholder="My Awesome App"
                                    className="w-full px-3 py-2.5 rounded-lg bg-[var(--muted)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none transition-colors"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1.5">Local Repository Path</label>
                                <input
                                    type="text"
                                    value={newProject.pathToLocalRepo}
                                    onChange={(e) => setNewProject({ ...newProject, pathToLocalRepo: e.target.value })}
                                    placeholder="/path/to/project or ./projects/client-name"
                                    className="w-full px-3 py-2.5 rounded-lg bg-[var(--muted)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none font-mono text-sm transition-colors"
                                />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={handleCreate}
                                    className="flex-1 py-2.5 rounded-lg bg-[var(--primary)] text-white font-medium hover:opacity-90 transition-opacity"
                                >
                                    Create
                                </button>
                                <button
                                    onClick={() => setShowCreate(false)}
                                    className="flex-1 py-2.5 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] font-medium hover:bg-[var(--border)] transition-colors"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Project Grid */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div key={i} className="h-40 rounded-xl bg-[var(--muted)] animate-pulse" />
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {projects.map((project) => (
                        <div key={project.id} className="glass rounded-xl p-5 group">
                            <div className="flex items-start justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    <FolderKanban className="w-5 h-5 text-[var(--accent)]" />
                                    <h3 className="font-semibold">{project.name}</h3>
                                </div>
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button
                                        onClick={() => handleDelete(project.id)}
                                        className="p-1.5 rounded-md hover:bg-[var(--destructive)]/10 text-[var(--muted-foreground)] hover:text-[var(--destructive)] transition-colors"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>

                            <p className="text-xs text-[var(--muted-foreground)] truncate font-mono mb-4">
                                {project.pathToLocalRepo}
                            </p>

                            <div className="flex items-center justify-between">
                                <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
                                    {project._count?.tasks || 0} tasks
                                </span>
                                <Link
                                    href={`/projects/${project.id}`}
                                    className="flex items-center gap-1 text-xs text-[var(--accent)] hover:underline"
                                >
                                    Kanban Board <ExternalLink className="w-3 h-3" />
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
