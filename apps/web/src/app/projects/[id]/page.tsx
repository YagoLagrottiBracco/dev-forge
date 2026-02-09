'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { KanbanBoard } from '@/components/kanban/kanban-board';
import { Plus, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function ProjectKanbanPage() {
    const params = useParams();
    const projectId = params.id as string;
    const [project, setProject] = useState<any>(null);
    const [tasks, setTasks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [newTask, setNewTask] = useState({ title: '', description: '', priority: 'MEDIUM' });

    const load = useCallback(async () => {
        const [proj, taskList] = await Promise.all([
            api.projects.get(projectId),
            api.tasks.list(projectId),
        ]);
        setProject(proj);
        setTasks(taskList);
        setLoading(false);
    }, [projectId]);

    useEffect(() => { load(); }, [load]);

    const handleCreate = async () => {
        if (!newTask.title) return;
        await api.tasks.create({ ...newTask, projectId });
        setNewTask({ title: '', description: '', priority: 'MEDIUM' });
        setShowCreate(false);
        load();
    };

    const handleStatusChange = async (taskId: string, newStatus: string) => {
        await api.tasks.updateStatus(taskId, newStatus);
        load();
    };

    if (loading) {
        return <div className="h-screen flex items-center justify-center text-[var(--muted-foreground)]">Loading...</div>;
    }

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link
                        href="/projects"
                        className="p-2 rounded-lg hover:bg-[var(--muted)] transition-colors text-[var(--muted-foreground)]"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold">{project?.name}</h1>
                        <p className="text-xs text-[var(--muted-foreground)] font-mono">
                            {project?.pathToLocalRepo}
                        </p>
                    </div>
                </div>
                <button
                    onClick={() => setShowCreate(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--primary)] text-white font-medium hover:opacity-90 transition-opacity text-sm"
                >
                    <Plus className="w-4 h-4" /> New Task
                </button>
            </div>

            {/* Create Task Modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="glass rounded-2xl p-6 w-full max-w-lg mx-4 animate-fade-in">
                        <h2 className="text-xl font-semibold mb-4">Create New Task</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1.5">Title</label>
                                <input
                                    type="text"
                                    value={newTask.title}
                                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                                    placeholder="Implement user authentication"
                                    className="w-full px-3 py-2.5 rounded-lg bg-[var(--muted)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none transition-colors"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1.5">Description</label>
                                <textarea
                                    value={newTask.description}
                                    onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                                    placeholder="Detailed description of what needs to be built..."
                                    rows={4}
                                    className="w-full px-3 py-2.5 rounded-lg bg-[var(--muted)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none transition-colors resize-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1.5">Priority</label>
                                <select
                                    value={newTask.priority}
                                    onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                                    className="w-full px-3 py-2.5 rounded-lg bg-[var(--muted)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none transition-colors"
                                >
                                    <option value="LOW">Low</option>
                                    <option value="MEDIUM">Medium</option>
                                    <option value="HIGH">High</option>
                                    <option value="CRITICAL">Critical</option>
                                </select>
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={handleCreate}
                                    className="flex-1 py-2.5 rounded-lg bg-[var(--primary)] text-white font-medium hover:opacity-90 transition-opacity"
                                >
                                    Create Task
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

            {/* Kanban Board */}
            <KanbanBoard tasks={tasks} onStatusChange={handleStatusChange} />
        </div>
    );
}
