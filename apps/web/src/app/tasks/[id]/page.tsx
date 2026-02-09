'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { MermaidViewer } from '@/components/mermaid/mermaid-viewer';
import { TerminalStream } from '@/components/terminal/terminal-stream';
import {
    ArrowLeft,
    CheckCircle2,
    XCircle,
    FileCode2,
    GitBranch,
    Clock,
    Bot,
    Send,
} from 'lucide-react';
import Link from 'next/link';

export default function TaskDetailPage() {
    const params = useParams();
    const router = useRouter();
    const taskId = params.id as string;
    const [task, setTask] = useState<any>(null);
    const [spec, setSpec] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState('');
    const [acting, setActing] = useState(false);
    const [activeTab, setActiveTab] = useState<'spec' | 'logs'>('spec');

    const load = async () => {
        const [taskData, approvalData] = await Promise.all([
            api.tasks.get(taskId),
            api.approval.getSpec(taskId).catch(() => null),
        ]);
        setTask(taskData);
        if (approvalData?.spec) setSpec(approvalData.spec);
        setLoading(false);
    };

    useEffect(() => { load(); }, [taskId]);

    const handleApprove = async () => {
        setActing(true);
        try {
            await api.approval.approve(taskId);
            load();
        } finally {
            setActing(false);
        }
    };

    const handleReject = async () => {
        if (!feedback.trim()) return;
        setActing(true);
        try {
            await api.approval.reject(taskId, feedback);
            setFeedback('');
            load();
        } finally {
            setActing(false);
        }
    };

    if (loading) {
        return (
            <div className="h-[80vh] flex items-center justify-center text-[var(--muted-foreground)]">
                <Bot className="w-8 h-8 animate-pulse mr-3" /> Loading task...
            </div>
        );
    }

    if (!task) return null;

    const statusColors: Record<string, string> = {
        TODO: 'bg-gray-500',
        ARCHITECTING: 'bg-amber-500',
        APPROVAL: 'bg-purple-500 animate-pulse-glow',
        CODING: 'bg-blue-500',
        QA: 'bg-orange-500',
        DONE: 'bg-green-500',
    };

    return (
        <div className="space-y-6 animate-fade-in max-w-6xl mx-auto">
            {/* Header */}
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => router.back()}
                        className="p-2 rounded-lg hover:bg-[var(--muted)] transition-colors text-[var(--muted-foreground)]"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <h1 className="text-2xl font-bold">{task.title}</h1>
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium text-white ${statusColors[task.status]}`}>
                                {task.status}
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-[var(--muted-foreground)]">
                            {task.assignedBranch && (
                                <span className="flex items-center gap-1 font-mono">
                                    <GitBranch className="w-3 h-3" /> {task.assignedBranch}
                                </span>
                            )}
                            <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {new Date(task.createdAt).toLocaleDateString()}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Description */}
            <div className="glass rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-2 text-[var(--muted-foreground)]">Description</h3>
                <p className="text-sm leading-relaxed">{task.description}</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-[var(--muted)] rounded-lg p-1 w-fit">
                <button
                    onClick={() => setActiveTab('spec')}
                    className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'spec'
                            ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                            : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                        }`}
                >
                    Architecture Spec
                </button>
                <button
                    onClick={() => setActiveTab('logs')}
                    className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'logs'
                            ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                            : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                        }`}
                >
                    Agent Logs
                </button>
            </div>

            {/* Tab Content */}
            {activeTab === 'spec' ? (
                <div className="space-y-6">
                    {/* Mermaid Diagram */}
                    {spec?.mermaidGraph && (
                        <div className="glass rounded-xl p-5">
                            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
                                <Bot className="w-4 h-4 text-[var(--accent)]" /> Architecture Diagram
                            </h3>
                            <MermaidViewer chart={spec.mermaidGraph} />
                        </div>
                    )}

                    {/* Files to Create */}
                    {spec?.filesToCreate && (
                        <div className="glass rounded-xl p-5">
                            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
                                <FileCode2 className="w-4 h-4 text-[var(--accent)]" /> Files to Create ({spec.filesToCreate.length})
                            </h3>
                            <div className="space-y-2">
                                {(Array.isArray(spec.filesToCreate) ? spec.filesToCreate : []).map((file: any, i: number) => (
                                    <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-[var(--muted)]/50">
                                        <FileCode2 className="w-4 h-4 mt-0.5 text-[var(--muted-foreground)]" />
                                        <div>
                                            <p className="text-sm font-mono font-medium">{file.path}</p>
                                            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{file.description}</p>
                                        </div>
                                        <span className="ml-auto text-[10px] px-2 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)]">
                                            {file.language}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Approval Actions */}
                    {task.status === 'APPROVAL' && (
                        <div className="glass rounded-xl p-5 border-[var(--accent)]/30">
                            <h3 className="text-sm font-semibold mb-4 text-[var(--accent)]">
                                ⚡ Action Required: Review & Approve
                            </h3>

                            <div className="flex gap-3 mb-4">
                                <button
                                    onClick={handleApprove}
                                    disabled={acting}
                                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
                                >
                                    <CheckCircle2 className="w-4 h-4" />
                                    {acting ? 'Processing...' : 'Approve & Execute'}
                                </button>
                            </div>

                            <div className="border-t border-[var(--border)] pt-4">
                                <label className="block text-sm font-medium mb-2">Request Changes</label>
                                <div className="flex gap-2">
                                    <textarea
                                        value={feedback}
                                        onChange={(e) => setFeedback(e.target.value)}
                                        placeholder="Describe what needs to be changed..."
                                        rows={2}
                                        className="flex-1 px-3 py-2 rounded-lg bg-[var(--muted)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none transition-colors resize-none text-sm"
                                    />
                                    <button
                                        onClick={handleReject}
                                        disabled={acting || !feedback.trim()}
                                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--destructive)] text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 self-end"
                                    >
                                        <Send className="w-4 h-4" /> Reject
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* No spec yet */}
                    {!spec && task.status === 'TODO' && (
                        <div className="text-center py-16 glass rounded-xl">
                            <Bot className="w-12 h-12 mx-auto mb-4 text-[var(--muted-foreground)]" />
                            <h3 className="text-lg font-medium mb-2">No spec generated yet</h3>
                            <p className="text-sm text-[var(--muted-foreground)]">
                                Move this task to &quot;Architecting&quot; on the Kanban board to start the AI agent
                            </p>
                        </div>
                    )}
                </div>
            ) : (
                <TerminalStream taskId={taskId} />
            )}
        </div>
    );
}
