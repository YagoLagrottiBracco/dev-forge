'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { KanbanBoard } from '@/components/kanban/kanban-board';
import { AgentTerminal } from '@/components/kanban/agent-terminal';
import { CodeReviewModal } from '@/components/kanban/code-review-modal';
import { Plus, ArrowLeft, Download } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { getSocket, joinProjectRoom, leaveProjectRoom } from '@/lib/socket';
import { useNotifications } from '@/context/notification-context';
import { useSettings } from '@/context/settings-context';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { TaskPriority } from '@dev-forge/shared';
import { Loader2 } from 'lucide-react';

export default function ProjectKanbanPage() {
    const params = useParams();
    const projectId = params.id as string;
    const [project, setProject] = useState<any>(null);
    const [tasks, setTasks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [newTask, setNewTask] = useState<{ title: string; description: string; priority: TaskPriority }>({ title: '', description: '', priority: 'MEDIUM' as TaskPriority });
    const [isCreating, setIsCreating] = useState(false);
    const [taskToDelete, setTaskToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const { addNotification } = useNotifications();
    const { settings } = useSettings();
    const credits = settings?.credits || 0;

    const [reviewTaskId, setReviewTaskId] = useState<string | null>(null);

    const totalAiCost = tasks.reduce((sum, task) => sum + (task.estimatedCost || 0), 0);
    const activeAgentTask = tasks.find(t => ['ARCHITECTING', 'CODING', 'QA_GEN', 'QA', 'SECURITY'].includes(t.status));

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
        setIsCreating(true);
        try {
            await api.tasks.create({ ...newTask, projectId });
            // Notification handled by socket
            setNewTask({ title: '', description: '', priority: 'MEDIUM' as TaskPriority });
            setShowCreate(false);
        } catch (error) {
            addNotification('error', 'Creation Failed', 'Failed to create task');
        } finally {
            setIsCreating(false);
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

    const handleDeleteTask = (taskId: string) => {
        setTaskToDelete(taskId);
    };

    const confirmDeleteTask = async () => {
        if (!taskToDelete) return;
        setIsDeleting(true);
        try {
            await api.tasks.delete(taskToDelete);
            // WebSocket will handle state update and toast
            setTaskToDelete(null);
        } catch (error) {
            addNotification('error', 'Deletion Failed', 'Failed to delete task');
        } finally {
            setIsDeleting(false);
        }
    };

    const handleExportZip = async () => {
        if (!project) return;
        setIsExporting(true);
        toast.loading('Generating ZIP file...', { id: 'export-zip' });
        try {
            await api.projects.exportProjectAsZip(project.id, project.name);
            toast.success('Project exported successfully', { id: 'export-zip' });
        } catch (error) {
            console.error('Export failed:', error);
            toast.error('Failed to export project', { id: 'export-zip' });
        } finally {
            setIsExporting(false);
        }
    };

    if (loading) {
        return (
            <div className="h-screen flex items-center justify-center">
                <div className="w-8 h-8 rounded-full border-2 border-[var(--primary)] border-t-transparent animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-slide-up-fade">
            {/* Header */}
            <div className="flex flex-col gap-6">
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                        <Link
                            href="/projects"
                            className="p-2.5 rounded-xl bg-[var(--surface-elevated)]/50 hover:bg-[var(--muted)] border border-[var(--border)] transition-all duration-200 text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:shadow-sm flex-shrink-0 mt-1"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <div className="flex flex-col flex-1 min-w-0">
                            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-white to-white/70 text-transparent bg-clip-text truncate">
                                {project?.name}
                            </h1>
                            <p className="text-sm text-[var(--muted-foreground)] font-mono mt-1 flex items-center gap-3 truncate">
                                <span className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse shadow-[0_0_10px_rgba(168,85,247,0.8)] flex-shrink-0"></span>
                                    <span className="truncate">{project?.pathToLocalRepo}</span>
                                </span>
                                {totalAiCost > 0 && (
                                    <span className="flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-medium border border-emerald-500/20 shadow-sm" title="Total AI Cost for Project">
                                        Total AI Cost: ~${totalAiCost.toFixed(4)}
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleExportZip}
                            disabled={isExporting}
                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-all duration-300 text-sm bg-[var(--surface-elevated)] border border-[var(--border)] hover:bg-[var(--muted)] text-[var(--foreground)] disabled:opacity-50"
                        >
                            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                            <span className="hidden sm:inline">Export ZIP</span>
                        </button>
                        <button
                            onClick={() => setShowCreate(true)}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-medium transition-all duration-300 text-sm bg-gradient-to-r from-[var(--primary)] to-[var(--gradient-end)] text-white hover:scale-105 hover:shadow-[0_0_25px_rgba(139,92,246,0.35)] shadow-lg"
                        >
                            <Plus className="w-4 h-4" /> New Task
                        </button>
                    </div>
                </div>

                {/* Premium Description Card */}
                {project?.description && (
                    <div className="relative group">
                        <div className="absolute inset-0 bg-gradient-to-r from-[var(--primary)]/10 via-[var(--accent)]/5 to-transparent blur-xl opacity-50 group-hover:opacity-100 transition-opacity duration-500 rounded-3xl -z-10"></div>
                        <div className="glass rounded-2xl p-6 border border-[var(--border)]/50 shadow-sm backdrop-blur-md relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-[var(--primary)] to-[var(--accent)]"></div>
                            <div className="prose prose-sm prose-invert max-w-none prose-p:leading-relaxed prose-p:text-slate-300 prose-headings:text-slate-100 prose-a:text-[var(--primary)] prose-a:no-underline hover:prose-a:underline prose-li:text-slate-300">
                                <ReactMarkdown>
                                    {project.description}
                                </ReactMarkdown>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Create Task Modal */}
            {showCreate && createPortal(
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200">
                    <div
                        className="glass rounded-3xl p-8 w-full max-w-lg flex flex-col gap-6 animate-scale-in shadow-2xl shadow-black/50 border border-[var(--border)]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-semibold bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
                                Create New Task
                            </h2>
                            <button
                                onClick={() => setShowCreate(false)}
                                className="p-2 rounded-full hover:bg-[var(--muted)]/50 transition-colors text-[var(--muted-foreground)] hover:text-white"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                            </button>
                        </div>

                        <div className="space-y-5">
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-[var(--muted-foreground)] ml-1">Title</label>
                                <Input
                                    value={newTask.title}
                                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                                    placeholder="e.g., Implement User Authentication"
                                    className="bg-[var(--surface-elevated)]/50 focus:bg-[var(--surface-elevated)] transition-colors"
                                    autoFocus
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium text-[var(--muted-foreground)] ml-1">Description</label>
                                <textarea
                                    value={newTask.description}
                                    onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                                    placeholder="Detailed description of what needs to be built..."
                                    rows={5}
                                    className="flex w-full rounded-xl border border-input bg-[var(--surface-elevated)]/50 px-4 py-3 text-sm ring-offset-background placeholder:text-muted-foreground/60 focus-visible:outline-none focus:bg-[var(--surface-elevated)] focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-[var(--accent)]/40 transition-all duration-200 resize-none shadow-sm shadow-black/10"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium text-[var(--muted-foreground)] ml-1">Priority</label>
                                <Select
                                    value={newTask.priority}
                                    onValueChange={(val) => setNewTask({ ...newTask, priority: val as TaskPriority })}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select priority" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="LOW">Low Priority</SelectItem>
                                        <SelectItem value="MEDIUM">Medium Priority</SelectItem>
                                        <SelectItem value="HIGH">High Priority</SelectItem>
                                        <SelectItem value="CRITICAL">Critical</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="flex gap-3 pt-4">
                                <Button
                                    variant="ghost"
                                    onClick={() => setShowCreate(false)}
                                    className="flex-1"
                                    disabled={isCreating}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleCreate}
                                    className="flex-1 bg-gradient-to-r from-[var(--primary)] to-[var(--gradient-end)] hover:shadow-lg hover:shadow-[var(--primary)]/20 border-0"
                                    disabled={isCreating || !newTask.title}
                                >
                                    {isCreating ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                            Creating...
                                        </>
                                    ) : (
                                        'Create Task'
                                    )}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Delete Task Confirmation Modal */}
            {taskToDelete && createPortal(
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200">
                    <div
                        className="glass rounded-3xl p-8 w-full max-w-md flex flex-col gap-6 animate-scale-in shadow-2xl shadow-red-900/20 border border-red-500/20"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex flex-col items-center text-center gap-4">
                            <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-2">
                                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-400"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></svg>
                            </div>
                            <h2 className="text-2xl font-bold text-white">Delete Task?</h2>
                            <p className="text-[var(--muted-foreground)]">
                                This action cannot be undone. This will permanently delete the task from this project.
                            </p>
                        </div>

                        <div className="flex gap-3 mt-2">
                            <Button
                                variant="ghost"
                                onClick={() => setTaskToDelete(null)}
                                className="flex-1"
                                disabled={isDeleting}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={confirmDeleteTask}
                                className="flex-1 bg-red-500 hover:bg-red-600 text-white border-0 shadow-lg shadow-red-500/20"
                                disabled={isDeleting}
                            >
                                {isDeleting ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                        Deleting...
                                    </>
                                ) : (
                                    'Delete Task'
                                )}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Kanban Board */}
            <KanbanBoard
                tasks={tasks}
                onStatusChange={handleStatusChange}
                onDeleteTask={handleDeleteTask}
                onReviewCode={(id) => setReviewTaskId(id)}
            />

            {/* Agent Terminal UI */}
            {activeAgentTask && (
                <AgentTerminal
                    taskId={activeAgentTask.id}
                    taskTitle={activeAgentTask.title}
                    nodeStatus={activeAgentTask.status}
                />
            )}

            {/* Code Review Modal */}
            {reviewTaskId && createPortal(
                <CodeReviewModal
                    taskId={reviewTaskId}
                    onClose={() => setReviewTaskId(null)}
                    onSuccess={() => {
                        load(); // Reload to fetch the updated state, or let websocket handle it
                    }}
                />,
                document.body
            )}
        </div>
    );
}
