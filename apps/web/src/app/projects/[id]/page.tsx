'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { KanbanBoard } from '@/components/kanban/kanban-board';
import { Plus, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { getSocket, joinProjectRoom, leaveProjectRoom } from '@/lib/socket';
import { useNotifications } from '@/context/notification-context';

export default function ProjectKanbanPage() {
    const params = useParams();
    const projectId = params.id as string;
    const [project, setProject] = useState<any>(null);
    const [tasks, setTasks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [newTask, setNewTask] = useState({ title: '', description: '', priority: 'MEDIUM' });
    const { addNotification } = useNotifications();

    // Use a ref to access latest tasks state inside socket handlers without re-binding
    const tasksRef = useRef<any[]>([]);
    useEffect(() => { tasksRef.current = tasks; }, [tasks]);

    const load = useCallback(async () => {
        try {
            const [proj, taskList] = await Promise.all([
                api.projects.get(projectId),
                api.tasks.list(projectId),
            ]);
            setProject(proj);
            setTasks(taskList);
        } catch (error) {
            toast.error('Failed to load project data');
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    useEffect(() => { load(); }, [load]);

    // WebSocket Subscription
    useEffect(() => {
        joinProjectRoom(projectId);
        const socket = getSocket();

        const handleTaskCreated = (payload: any) => {
            if (payload.projectId !== projectId) return;
            const exists = tasksRef.current.find(t => t.id === payload.task.id);
            if (!exists) {
                setTasks(prev => [payload.task, ...prev]);
                addNotification('success', 'Task Created', `Task "${payload.task.title}" created via agent`, `/tasks/${payload.task.id}`);
            }
        };

        const handleTaskUpdated = (payload: any) => {
            if (payload.projectId !== projectId) return;
            setTasks(prev => prev.map(t => t.id === payload.taskId ? payload.task : t));
            addNotification('warning', 'Task Updated', `Task "${payload.task.title}" updated`, `/tasks/${payload.task.id}`);
        };

        const handleTaskDeleted = (payload: any) => {
            if (payload.projectId !== projectId) return;
            setTasks(prev => prev.filter(t => t.id !== payload.taskId));
            addNotification('error', 'Task Deleted', 'A task was deleted from this project');
        };

        socket.on('project:task_created', handleTaskCreated);
        socket.on('project:task_updated', handleTaskUpdated);
        socket.on('project:task_deleted', handleTaskDeleted);

        return () => {
            socket.off('project:task_created', handleTaskCreated);
            socket.off('project:task_updated', handleTaskUpdated);
            socket.off('project:task_deleted', handleTaskDeleted);
            leaveProjectRoom(projectId);
        };
    }, [projectId]);

    const handleCreate = async () => {
        if (!newTask.title) return;
        try {
            await api.tasks.create({ ...newTask, projectId });
            // Notification handled by socket
            setNewTask({ title: '', description: '', priority: 'MEDIUM' });
            setShowCreate(false);
        } catch (error) {
            addNotification('error', 'Creation Failed', 'Failed to create task');
        }
    };

    const handleStatusChange = async (taskId: string, newStatus: string) => {
        const previousTasks = [...tasks];
        try {
            setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
            await api.tasks.updateStatus(taskId, newStatus);
            // Socket handles notification for others, but for self? 
            // Better to let socket handle it to avoid duplicates, OR manual here.
            // Socket sends 'TASK_UPDATED' to everyone including sender? 
            // Usually yes. So I'll remove manual success toast/notification here.
        } catch (error) {
            addNotification('error', 'Update Failed', 'Failed to update status');
            setTasks(previousTasks); // Revert
        }
    };

    const handleDeleteTask = async (taskId: string) => {
        if (!confirm('Are you sure you want to delete this task?')) return;
        try {
            await api.tasks.delete(taskId);
            // WebSocket will handle state update and toast
        } catch (error) {
            addNotification('error', 'Deletion Failed', 'Failed to delete task');
        }
    };

    if (loading) {
        return <div className="h-screen flex items-center justify-center text-[var(--muted-foreground)]">Loading...</div>;
    }

    return (
        <div className="space-y-6">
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
            <KanbanBoard tasks={tasks} onStatusChange={handleStatusChange} onDeleteTask={handleDeleteTask} />
        </div>
    );
}
