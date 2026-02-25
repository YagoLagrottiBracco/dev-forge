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
    Layout,
    Terminal,
    AlertTriangle
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github-dark.css';
import Link from 'next/link';
import { TechStackSelector } from '@/components/agents/tech-stack-selector';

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

    // Architect Selection State
    const [selectedStackIndex, setSelectedStackIndex] = useState(0);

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
            // Include spec updates if technical requirements has stack options
            const specUpdates = spec?.technicalRequirements?.stackOptions ? {
                technicalRequirements: {
                    ...spec.technicalRequirements,
                    selectedStackIndex,
                    // Merge selected stack details into main fields for easier access?
                    // For now, backend keeps them in stackOptions and we just save the index
                }
            } : undefined;

            await api.approval.approve(taskId, {
                action: 'approve',
                specUpdates
            });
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
            <div className="h-[80vh] flex items-center justify-center">
                <div className="w-8 h-8 rounded-full border-2 border-[var(--primary)] border-t-transparent animate-spin" />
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
        <div className="space-y-6 animate-slide-up-fade max-w-6xl mx-auto">
            {/* Header */}
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => router.back()}
                        className="p-2.5 rounded-xl hover:bg-[var(--muted)]/60 transition-all duration-200 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <h1 className="text-2xl font-bold">{task.title}</h1>
                            <span className={`px-3 py-1 rounded-full text-xs font-medium text-white shadow-sm ${statusColors[task.status]}`}>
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
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--accent)]/40 hover:shadow-sm transition-all duration-200 disabled:opacity-50"
                    >
                        <GitBranch className="w-4 h-4" />
                        {acting ? 'Committing...' : 'Commit Changes'}
                    </button>
                )}
            </div>

            {/* Description */}
            <div className="glass rounded-2xl p-6">
                <h3 className="text-sm font-semibold mb-2.5 text-[var(--muted-foreground)] uppercase tracking-wider">Description</h3>
                <p className="text-sm leading-relaxed">{task.description}</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-[var(--muted)] rounded-xl p-1 w-fit">
                {tabs.map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${activeTab === tab.key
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
                    <div className="glass rounded-2xl p-6">
                        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                            <Bot className="w-4 h-4 text-[var(--accent)]" /> Plan Summary
                        </h3>

                        {/* Tech Stack Selection */}
                        {spec?.technicalRequirements?.stackOptions && Array.isArray(spec.technicalRequirements.stackOptions) && (
                            <div className="mb-6">
                                <TechStackSelector
                                    options={spec.technicalRequirements.stackOptions}
                                    selectedIndex={spec.technicalRequirements.selectedStackIndex ?? selectedStackIndex}
                                    onSelect={setSelectedStackIndex}
                                    readOnly={task.status !== 'APPROVAL'}
                                />
                            </div>
                        )}

                        <div className="text-sm space-y-2 text-[var(--muted-foreground)] border-t border-[var(--border)] pt-4">
                            {spec?.technicalRequirements && (
                                <div className="space-y-1.5">
                                    {spec.technicalRequirements.architecture && (
                                        <p><span className="text-[var(--foreground)] font-medium">Architecture:</span> {spec.technicalRequirements.architecture}</p>
                                    )}
                                    {spec.technicalRequirements.notes && (
                                        <p><span className="text-[var(--foreground)] font-medium">Notes:</span> {spec.technicalRequirements.notes}</p>
                                    )}
                                </div>
                            )}
                            {spec?.filesToCreate && (
                                <p className="mt-2 pt-2 border-t border-[var(--border)] text-xs">
                                    📁 {Array.isArray(spec.filesToCreate) ? spec.filesToCreate.length : 0} files planned for creation
                                </p>
                            )}
                        </div>
                    </div>


                    {/* Diagrams Section */}
                    {(spec?.mermaidGraph || (spec?.technicalRequirements?.diagrams && spec.technicalRequirements.diagrams.length > 0)) && (
                        <div className="glass rounded-2xl p-6">
                            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
                                <Layout className="w-4 h-4 text-[var(--accent)]" />
                                {spec?.technicalRequirements?.diagrams?.length > 0 ? 'Architecture Diagrams' : 'System Flow'}
                            </h3>

                            <div className="space-y-8">
                                {/* Main Flowchart */}
                                {spec.mermaidGraph && (
                                    <div>
                                        {spec?.technicalRequirements?.diagrams?.length > 0 && (
                                            <h4 className="text-xs font-semibold text-[var(--muted-foreground)] mb-2 uppercase tracking-wide">Main System Flow</h4>
                                        )}
                                        <MermaidViewer chart={spec.mermaidGraph.replace(/class Diagram/g, 'classDiagram')} />
                                    </div>
                                )}

                                {/* Additional Diagrams */}
                                {spec?.technicalRequirements?.diagrams?.map((dia: any, idx: number) => (
                                    <div key={idx} className="pt-6 border-t border-[var(--border)]">
                                        <h4 className="text-xs font-semibold text-[var(--muted-foreground)] mb-2 uppercase tracking-wide">
                                            {dia.title || `${dia.type} Diagram`}
                                        </h4>
                                        <MermaidViewer chart={dia.content} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Files to Create */}
                    {spec?.filesToCreate && (
                        <div className="glass rounded-2xl p-6">
                            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
                                <FileCode2 className="w-4 h-4 text-[var(--accent)]" /> Files to Create ({Array.isArray(spec.filesToCreate) ? spec.filesToCreate.length : 0})
                            </h3>
                            <div className="space-y-2">
                                {(Array.isArray(spec.filesToCreate) ? spec.filesToCreate : []).map((file: any, i: number) => (
                                    <button
                                        key={i}
                                        onClick={() => handleFileClick(file)}
                                        className="w-full flex items-start gap-3 p-3.5 rounded-xl bg-[var(--muted)]/50 hover:bg-[var(--muted)]/80 transition-all duration-200 text-left group cursor-pointer"
                                    >
                                        <FileCode2 className="w-4 h-4 mt-0.5 text-[var(--muted-foreground)] group-hover:text-[var(--accent)] transition-colors" />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-mono font-medium group-hover:text-[var(--accent)] transition-colors">{file.path}</p>
                                            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{file.description}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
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
                        <div className="glass rounded-2xl p-6 border-[var(--accent)]/30 gradient-border">
                            <h3 className="text-sm font-semibold mb-4 text-[var(--accent)]">
                                ⚡ Action Required: Review & Approve
                            </h3>

                            <div className="flex gap-3 mb-4">
                                <button
                                    onClick={handleApprove}
                                    disabled={acting}
                                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-green-600 text-white font-medium hover:bg-green-500 hover:shadow-[0_0_20px_rgba(34,197,94,0.2)] transition-all duration-200 disabled:opacity-50"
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
                                        className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-ring/20 transition-all duration-200 resize-none text-sm"
                                    />
                                    <button
                                        onClick={handleReject}
                                        disabled={acting || !feedback.trim()}
                                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--destructive)] text-white font-medium hover:shadow-[0_0_20px_rgba(239,68,68,0.2)] transition-all duration-200 disabled:opacity-50 self-end"
                                    >
                                        <Send className="w-4 h-4" /> Reject
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* No spec yet */}
                    {!spec && task.status === 'TODO' && (
                        <div className="text-center py-16 glass rounded-2xl">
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
                        <div className="text-center py-12 glass rounded-2xl text-[var(--muted-foreground)]">
                            <Bot className="w-8 h-8 mx-auto mb-3 animate-pulse" />
                            <p className="text-sm">Loading agent runs...</p>
                        </div>
                    ) : runs.length === 0 ? (
                        <div className="text-center py-12 glass rounded-2xl text-[var(--muted-foreground)]">
                            <Bot className="w-8 h-8 mx-auto mb-3 opacity-30" />
                            <p className="text-sm">No agent runs yet</p>
                            <p className="text-xs mt-1">Runs appear when the AI agent processes this task</p>
                        </div>
                    ) : (
                        runs.map((run) => (
                            <div key={run.id} className="glass rounded-2xl overflow-hidden">

                                {/* QA Summary Highlight */}
                                {run.checkpointData?.qa_summary && (
                                    <div className={`px-5 py-4 border-b border-[var(--border)] ${run.checkpointData.qa_summary.includes('Passed') ? 'bg-green-500/5' : 'bg-red-500/5'}`}>
                                        <h4 className={`text-sm font-semibold mb-3 flex items-center gap-2 ${run.checkpointData.qa_summary.includes('Passed') ? 'text-green-500' : 'text-red-500'}`}>
                                            {run.checkpointData.qa_summary.includes('Passed') ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                                            QA TDD Report
                                        </h4>
                                        <div className="prose prose-invert prose-sm max-w-none prose-pre:bg-[#121212] prose-pre:border prose-pre:border-[var(--border)] prose-pre:p-3 prose-pre:rounded-xl">
                                            <ReactMarkdown rehypePlugins={[rehypeHighlight]}>
                                                {run.checkpointData.qa_summary}
                                            </ReactMarkdown>
                                        </div>
                                    </div>
                                )}

                                {/* Run Header */}
                                <div className="flex items-center justify-between px-5 py-3.5 bg-[var(--surface-elevated)] border-b border-[var(--border)]">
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
                                <div className="p-5 max-h-[500px] overflow-y-auto space-y-3 bg-[#0a0a0a]">
                                    {Array.isArray(run.logs) && run.logs.length > 0 ? (
                                        run.logs.map((log: any, i: number) => {
                                            const isError = log.level === 'error';
                                            const isWarn = log.level === 'warn';
                                            const hasCode = log.message.includes('```');

                                            return (
                                                <div
                                                    key={i}
                                                    className={`flex flex-col gap-1.5 p-3 rounded-xl border ${isError ? 'bg-red-500/10 border-red-500/20 text-red-200' :
                                                            isWarn ? 'bg-yellow-500/10 border-yellow-500/20 text-yellow-200' :
                                                                'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--foreground)]'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-3 mb-1">
                                                        <span className="text-[var(--muted-foreground)] text-[10px] shrink-0 font-mono tracking-wider bg-[#121212] px-2 py-0.5 rounded-full border border-[var(--border)]">
                                                            <Clock className="w-3 h-3 inline mr-1 opacity-50" />
                                                            {new Date(log.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                                        </span>
                                                        <span className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 ${nodeColors[log.node] || 'text-gray-400'}`}>
                                                            <Terminal className="w-3.5 h-3.5" />
                                                            {log.node}
                                                        </span>
                                                        {isError && <AlertTriangle className="w-3.5 h-3.5 text-red-400 ml-auto" />}
                                                    </div>

                                                    <div className="text-sm font-mono overflow-x-auto leading-relaxed">
                                                        {hasCode ? (
                                                            <div className="prose prose-invert prose-sm max-w-none prose-pre:my-2 prose-pre:bg-[#121212] prose-pre:border prose-pre:border-[var(--border)] prose-pre:p-3 prose-pre:rounded-lg">
                                                                <ReactMarkdown rehypePlugins={[rehypeHighlight]}>
                                                                    {log.message}
                                                                </ReactMarkdown>
                                                            </div>
                                                        ) : (
                                                            <span className="whitespace-pre-wrap">{log.message}</span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="flex flex-col items-center justify-center py-8 text-[var(--muted-foreground)]">
                                            <Activity className="w-8 h-8 mb-2 opacity-20" />
                                            <p className="text-sm">No logs recorded for this run</p>
                                        </div>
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
