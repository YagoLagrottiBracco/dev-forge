'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { MermaidViewer } from '@/components/mermaid/mermaid-viewer';
import { TerminalStream } from '@/components/terminal/terminal-stream';
import { FilePreviewModal } from '@/components/modals/file-preview-modal';
import {
    ArrowLeft,
    CheckCircle2,
    XCircle,
    FileCode2,
    GitBranch,
    Clock,
    Bot,
    Send,
    Activity,
    Eye,
    ChevronRight,
    AlertCircle,
} from 'lucide-react';
import Link from 'next/link';

interface AgentRun {
    id: string;
    status: string;
    currentNode: string | null;
    stepsCompleted: number;
    logs: any[];
    startedAt: string;
    finishedAt: string | null;
    checkpointData?: any;
}

export default function TaskDetailPage() {
    const params = useParams();
    const router = useRouter();
    const taskId = params.id as string;
    const [task, setTask] = useState<any>(null);
    const [spec, setSpec] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState('');
    const [acting, setActing] = useState(false);
    const [activeTab, setActiveTab] = useState<'spec' | 'logs' | 'runs'>('spec');
    const [runs, setRuns] = useState<AgentRun[]>([]);
    const [runsLoading, setRunsLoading] = useState(false);

    // File preview modal state
    const [previewFile, setPreviewFile] = useState<{
        path: string;
        language: string;
        description: string;
    } | null>(null);
    const [previewContent, setPreviewContent] = useState<string | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);

    const load = async () => {
        const [taskData, approvalData] = await Promise.all([
            api.tasks.get(taskId),
            api.approval.getSpec(taskId).catch(() => null),
        ]);
        setTask(taskData);
        if (approvalData?.spec) setSpec(approvalData.spec);
        setLoading(false);
    };

    const loadRuns = useCallback(async () => {
        setRunsLoading(true);
        try {
            const data = await api.tasks.getRuns(taskId);
            setRuns(data);
        } catch {
            // ignore
        } finally {
            setRunsLoading(false);
        }
    }, [taskId]);

    useEffect(() => { load(); }, [taskId]);

    useEffect(() => {
        if (activeTab === 'runs') {
            loadRuns();
        }
    }, [activeTab, loadRuns]);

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

    const handleCommit = async () => {
        // eslint-disable-next-line no-alert
        const message = prompt('Commit message:', `Task ${task.title} completed`);
        if (!message) return;
        setActing(true);
        try {
            await api.projects.commit(task.projectId, message);
            // eslint-disable-next-line no-alert
            alert('Changes committed successfully!');
        } catch (e: any) {
            // eslint-disable-next-line no-alert
            alert(`Commit failed: ${e.message}`);
        } finally {
            setActing(false);
        }
    };

    const handleFileClick = async (file: { path: string; language: string; description: string }) => {
        setPreviewFile(file);
        setPreviewContent(null);
        setPreviewLoading(true);
        try {
            const data = await api.tasks.getFileContent(taskId, file.path);
            setPreviewContent(data.content);
        } catch {
            setPreviewContent(null);
        } finally {
            setPreviewLoading(false);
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

    const runStatusColors: Record<string, string> = {
        RUNNING: 'text-blue-400',
        WAITING_APPROVAL: 'text-purple-400',
        COMPLETED: 'text-green-400',
        FAILED: 'text-red-400',
    };

    const nodeColors: Record<string, string> = {
        architect: 'text-amber-400',
        coder: 'text-blue-400',
        qa_vision: 'text-orange-400',
        system: 'text-purple-400',
    };

    const tabs = [
        { key: 'spec' as const, label: 'Architecture Spec', icon: Bot },
        { key: 'logs' as const, label: 'Agent Logs', icon: Activity },
        { key: 'runs' as const, label: 'Agent Runs', icon: Eye },
    ];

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
                {task.status === 'DONE' && (
                    <button
                        onClick={handleCommit}
                        disabled={acting}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--card)] border border-[var(--border)] hover:border-[var(--accent)] transition-colors disabled:opacity-50"
                    >
                        <GitBranch className="w-4 h-4" />
                        {acting ? 'Committing...' : 'Commit Changes'}
                    </button>
                )}
            </div>

            {/* Description */}
            <div className="glass rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-2 text-[var(--muted-foreground)]">Description</h3>
                <p className="text-sm leading-relaxed">{task.description}</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-[var(--muted)] rounded-lg p-1 w-fit">
                {tabs.map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === tab.key
                            ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
                            : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                            }`}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'spec' ? (
                <div className="space-y-6">
                    {/* Logical Summary */}
                    {spec && (
                        <div className="glass rounded-xl p-5">
                            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                <Bot className="w-4 h-4 text-[var(--accent)]" /> Plan Summary
                            </h3>
                            <div className="text-sm space-y-2 text-[var(--muted-foreground)]">
                                {spec.technicalRequirements && (
                                    <div className="space-y-1.5">
                                        {spec.technicalRequirements.framework && (
                                            <p><span className="text-[var(--foreground)] font-medium">Framework:</span> {spec.technicalRequirements.framework}</p>
                                        )}
                                        {spec.technicalRequirements.architecture && (
                                            <p><span className="text-[var(--foreground)] font-medium">Architecture:</span> {spec.technicalRequirements.architecture}</p>
                                        )}
                                        {spec.technicalRequirements.dependencies && Array.isArray(spec.technicalRequirements.dependencies) && spec.technicalRequirements.dependencies.length > 0 && (
                                            <p><span className="text-[var(--foreground)] font-medium">Dependencies:</span> {spec.technicalRequirements.dependencies.join(', ')}</p>
                                        )}
                                        {spec.technicalRequirements.notes && (
                                            <p><span className="text-[var(--foreground)] font-medium">Notes:</span> {spec.technicalRequirements.notes}</p>
                                        )}
                                    </div>
                                )}
                                {spec.filesToCreate && (
                                    <p className="mt-2 pt-2 border-t border-[var(--border)] text-xs">
                                        📁 {Array.isArray(spec.filesToCreate) ? spec.filesToCreate.length : 0} files planned for creation
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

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
                                <FileCode2 className="w-4 h-4 text-[var(--accent)]" /> Files to Create ({Array.isArray(spec.filesToCreate) ? spec.filesToCreate.length : 0})
                            </h3>
                            <div className="space-y-2">
                                {(Array.isArray(spec.filesToCreate) ? spec.filesToCreate : []).map((file: any, i: number) => (
                                    <button
                                        key={i}
                                        onClick={() => handleFileClick(file)}
                                        className="w-full flex items-start gap-3 p-3 rounded-lg bg-[var(--muted)]/50 hover:bg-[var(--muted)]/80 transition-colors text-left group cursor-pointer"
                                    >
                                        <FileCode2 className="w-4 h-4 mt-0.5 text-[var(--muted-foreground)] group-hover:text-[var(--accent)] transition-colors" />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-mono font-medium group-hover:text-[var(--accent)] transition-colors">{file.path}</p>
                                            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{file.description}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)]">
                                                {file.language}
                                            </span>
                                            <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] opacity-0 group-hover:opacity-100 transition-opacity" />
                                        </div>
                                    </button>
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
            ) : activeTab === 'logs' ? (
                <TerminalStream taskId={taskId} />
            ) : (
                /* Agent Runs Tab */
                <div className="space-y-4">
                    {runsLoading ? (
                        <div className="text-center py-12 glass rounded-xl text-[var(--muted-foreground)]">
                            <Bot className="w-8 h-8 mx-auto mb-3 animate-pulse" />
                            <p className="text-sm">Loading agent runs...</p>
                        </div>
                    ) : runs.length === 0 ? (
                        <div className="text-center py-12 glass rounded-xl text-[var(--muted-foreground)]">
                            <Bot className="w-8 h-8 mx-auto mb-3 opacity-30" />
                            <p className="text-sm">No agent runs yet</p>
                            <p className="text-xs mt-1">Runs appear when the AI agent processes this task</p>
                        </div>
                    ) : (
                        runs.map((run) => (
                            <div key={run.id} className="glass rounded-xl overflow-hidden">

                                {/* QA Summary Highlight */}
                                {run.checkpointData?.qa_summary && (
                                    <div className={`px-5 py-3 border-b border-[var(--border)] ${run.checkpointData.qa_summary.includes('Passed') ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
                                        <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                                            <Bot className="w-4 h-4" /> QA TDD Report
                                        </h4>
                                        <pre className="text-xs font-mono whitespace-pre-wrap opacity-90 overflow-x-auto">
                                            {run.checkpointData.qa_summary}
                                        </pre>
                                    </div>
                                )}

                                {/* Run Header */}
                                <div className="flex items-center justify-between px-5 py-3 bg-[#1a1a1a] border-b border-[var(--border)]">
                                    <div className="flex items-center gap-3">
                                        <span className={`font-medium text-sm ${runStatusColors[run.status] || 'text-gray-400'}`}>
                                            {run.status === 'RUNNING' && '⚡'}
                                            {run.status === 'COMPLETED' && '✅'}
                                            {run.status === 'FAILED' && '❌'}
                                            {run.status === 'WAITING_APPROVAL' && '⏳'}
                                            {' '}{run.status}
                                        </span>
                                        {run.currentNode && (
                                            <span className="text-xs text-[var(--muted-foreground)]">
                                                Node: <span className={nodeColors[run.currentNode] || ''}>{run.currentNode}</span>
                                            </span>
                                        )}
                                        <span className="text-xs text-[var(--muted-foreground)]">
                                            {run.stepsCompleted} steps
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 text-xs text-[var(--muted-foreground)]">
                                        <span>
                                            <Clock className="w-3 h-3 inline mr-1" />
                                            {new Date(run.startedAt).toLocaleString()}
                                        </span>
                                        {run.finishedAt && (
                                            <span>
                                                → {new Date(run.finishedAt).toLocaleTimeString()}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Run Logs */}
                                <div className="p-4 max-h-[300px] overflow-y-auto">
                                    {Array.isArray(run.logs) && run.logs.length > 0 ? (
                                        run.logs.map((log: any, i: number) => (
                                            <div key={i} className="flex gap-2 py-0.5">
                                                <span className="text-[var(--muted-foreground)] text-xs w-[75px] shrink-0 font-mono">
                                                    {new Date(log.timestamp).toLocaleTimeString()}
                                                </span>
                                                <span className={`text-xs w-[80px] shrink-0 font-medium ${nodeColors[log.node] || 'text-gray-400'}`}>
                                                    [{log.node}]
                                                </span>
                                                <span className={`text-xs ${log.level === 'error' ? 'text-red-400' : log.level === 'warn' ? 'text-yellow-400' : ''}`}>
                                                    {log.message}
                                                </span>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-xs text-[var(--muted-foreground)] text-center py-4">
                                            No logs recorded for this run
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* File Preview Modal */}
            <FilePreviewModal
                isOpen={!!previewFile}
                onClose={() => setPreviewFile(null)}
                filePath={previewFile?.path || ''}
                language={previewFile?.language || ''}
                description={previewFile?.description || ''}
                content={previewContent}
                loading={previewLoading}
            />
        </div>
    );
}
