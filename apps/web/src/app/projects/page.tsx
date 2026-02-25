'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
    FolderKanban,
    Plus,
    Trash2,
    ExternalLink,
    Settings2,
    Github,
    Lock,
    Globe,
    FileText,
    AlertCircle,
    CheckCircle2,
    Loader2,
    ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { useNotifications } from '@/context/notification-context';
import { ProjectCard } from '@/components/projects/project-card';
import { Button } from '@/components/ui/button';
import { getSocket } from '@/lib/socket';
import { useSettings } from '@/context/settings-context';

export default function ProjectsPage() {
    const [projects, setProjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const { addNotification } = useNotifications();
    const { settings } = useSettings();
    const [showCreate, setShowCreate] = useState(false);
    const [createMode, setCreateMode] = useState<'new' | 'import'>('new');
    const [availableProjects, setAvailableProjects] = useState<any[]>([]);
    const [loadingAvailable, setLoadingAvailable] = useState(false);
    const [newProject, setNewProject] = useState({ name: '', pathToLocalRepo: '' });

    // Deletion State
    const [projectToDelete, setProjectToDelete] = useState<any | null>(null);
    const [deleteGithubRepo, setDeleteGithubRepo] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // GitHub options (shared between new and import)
    const [createGithubRepo, setCreateGithubRepo] = useState(false);
    const [isPrivate, setIsPrivate] = useState(true);
    const [generateReadme, setGenerateReadme] = useState(true);
    const [githubStatus, setGithubStatus] = useState<{ connected: boolean; username: string | null; avatar?: string; scopes?: string[] }>({
        connected: false,
        username: null,
        scopes: [],
    });
    const [creationStep, setCreationStep] = useState<{ step: string, message: string } | null>(null);
    const [creationLog, setCreationLog] = useState<{ step: string, message: string, timestamp: number }[]>([]);

    const load = () => {
        api.projects.list()
            .then(setProjects)
            .catch(err => {
                console.error('Failed to load projects:', err);
                addNotification('error', 'Error', `Failed to load data: ${err.message}`);
            })
            .finally(() => setLoading(false));
    };

    const [githubRepos, setGithubRepos] = useState<any[]>([]);
    const [loadingGithubRepos, setLoadingGithubRepos] = useState(false);

    const loadGithubRepos = () => {
        setLoadingGithubRepos(true);
        api.projects.getGithubRepos()
            .then(setGithubRepos)
            .catch(err => {
                addNotification('error', 'GitHub Error', 'Failed to fetch repositories. Check your token.');
            })
            .finally(() => setLoadingGithubRepos(false));
    };

    const [isCreating, setIsCreating] = useState(false);
    const [isImporting, setIsImporting] = useState(false);

    const loadGithubStatus = () => {
        api.projects.getGithubStatus()
            .then(setGithubStatus)
            .catch(() => setGithubStatus({ connected: false, username: null }));
    };

    useEffect(() => { load(); }, []);

    useEffect(() => {
        if (showCreate) {
            loadGithubStatus();
        }
    }, [showCreate]);

    const handleCreate = async () => {
        if (!newProject.name || !newProject.pathToLocalRepo) return;
        setIsCreating(true);
        setCreationStep({ step: 'start', message: 'Starting...' });
        setCreationLog([]);

        // Listen for progress
        const socket = getSocket();
        const handleProgress = (data: { step: string, message: string }) => {
            setCreationStep(data);
            setCreationLog(prev => [...prev, { ...data, timestamp: Date.now() }]);
        };
        socket.on('project:create_progress', handleProgress);

        try {
            await api.projects.create({
                ...newProject,
                createGithubRepo,
                isPrivate,
                generateReadme,
                socketId: socket.id,
            });
            addNotification('success', 'Project Created', `Project "${newProject.name}" created successfully`, `/projects`);
            resetModal();
            load();
        } catch (error) {
            addNotification('error', 'Creation Failed', 'Failed to create project');
        } finally {
            setIsCreating(false);
            setCreationStep(null);
            socket.off('project:create_progress', handleProgress);
        }
    };

    const handleGithubImport = async (repo: any) => {
        setIsImporting(true);
        setCreationStep({ step: 'start', message: 'Starting GitHub import...' });
        setCreationLog([]);

        try {
            await api.projects.importFromGithub({
                name: repo.name,
                repoFullName: repo.full_name,
                repoUrl: repo.clone_url,
            });
            addNotification('success', 'Repository Imported', `Project "${repo.name}" imported successfully from GitHub`);
            resetModal();
            load();
        } catch (error: any) {
            addNotification('error', 'Import Failed', error.message || 'Failed to import repository');
        } finally {
            setIsImporting(false);
            setCreationStep(null);
        }
    };

    const resetModal = () => {
        setShowCreate(false);
        setNewProject({ name: '', pathToLocalRepo: '' });
        setCreateGithubRepo(false);
        setIsPrivate(true);
        setGenerateReadme(true);
    };

    const handleDeleteClick = (project: any) => {
        setProjectToDelete(project);
        setDeleteGithubRepo(false);
    };

    const confirmDelete = async () => {
        if (!projectToDelete) return;
        setIsDeleting(true);
        try {
            await api.projects.delete(projectToDelete.id, deleteGithubRepo);
            addNotification('success', 'Project Deleted', `Project "${projectToDelete.name}" was deleted`);
            load();
        } catch (error: any) {
            addNotification('error', 'Deletion Failed', error.message || 'Failed to delete project');
        } finally {
            setIsDeleting(false);
            setProjectToDelete(null);
        }
    };

    // --- GitHub Options Section (shared between New & Import) ---
    const githubOptionsSection = (
        <div className="border border-[var(--border)] rounded-2xl p-5 space-y-4 bg-[var(--muted)]/20">
            <div className="flex items-center gap-3">
                <Github className="w-5 h-5 text-[var(--muted-foreground)]" />
                <div className="flex-1">
                    <h3 className="text-sm font-semibold">GitHub Repository</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">Optionally create a GitHub repo for this project</p>
                </div>
                <button
                    type="button"
                    onClick={() => setCreateGithubRepo(!createGithubRepo)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${createGithubRepo ? 'bg-[var(--primary)]' : 'bg-[var(--muted)]'
                        }`}
                >
                    <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${createGithubRepo ? 'translate-x-6' : 'translate-x-1'
                            }`}
                    />
                </button>
            </div>

            {createGithubRepo && (
                <>
                    {!githubStatus.connected && (
                        <div className="flex items-center gap-2 text-xs text-amber-500 bg-amber-500/10 px-3 py-2 rounded-lg">
                            <AlertCircle className="w-4 h-4 flex-shrink-0" />
                            <span>
                                No GitHub token configured.{' '}
                                <Link href="/settings/integrations" className="underline font-medium">
                                    Add it in Settings → Integrations
                                </Link>
                            </span>
                        </div>
                    )}

                    {githubStatus.connected && (
                        <div className="flex items-center gap-2 text-xs text-green-500 bg-green-500/10 px-3 py-2 rounded-lg">
                            <Github className="w-3.5 h-3.5" />
                            <span>Connected as <strong>@{githubStatus.username}</strong></span>
                        </div>
                    )}

                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setIsPrivate(true)}
                            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-medium transition-all border ${isPrivate
                                ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)] shadow-sm shadow-purple-500/10'
                                : 'border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--accent)]'
                                }`}
                        >
                            <Lock className="w-3.5 h-3.5" />
                            Private
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsPrivate(false)}
                            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-medium transition-all border ${!isPrivate
                                ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)] shadow-sm shadow-purple-500/10'
                                : 'border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--accent)]'
                                }`}
                        >
                            <Globe className="w-3.5 h-3.5" />
                            Public
                        </button>
                    </div>

                    <label className="flex items-center gap-3 cursor-pointer group">
                        <div
                            className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-all duration-200 ${generateReadme
                                ? 'bg-[var(--primary)] border-[var(--primary)] shadow-sm shadow-purple-500/20'
                                : 'border-[var(--border)] group-hover:border-[var(--accent)]'
                                }`}
                            onClick={() => setGenerateReadme(!generateReadme)}
                        >
                            {generateReadme && (
                                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                            )}
                        </div>
                        <div>
                            <span className="text-sm font-medium flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5" />
                                Generate README.md
                            </span>
                            <p className="text-xs text-[var(--muted-foreground)]">Auto-detect tech stack and create a professional README</p>
                        </div>
                    </label>
                </>
            )}
        </div>
    );

    return (
        <div className="space-y-6 animate-slide-up-fade">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
                    <p className="text-[var(--muted-foreground)] mt-1.5">Manage your AI development projects</p>
                </div>
                <button
                    onClick={() => setShowCreate(true)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium transition-all duration-200 bg-gradient-to-r from-[var(--primary)] to-[var(--gradient-end)] text-white hover:shadow-[0_0_20px_rgba(139,92,246,0.25)]"
                >
                    <Plus className="w-4 h-4" /> New Project
                </button>
            </div>

            {/* Delete Confirmation Modal */}
            {projectToDelete && createPortal(
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200">
                    <div className="glass rounded-3xl p-8 w-full max-w-sm animate-scale-in shadow-2xl shadow-red-500/10 border-red-500/20">
                        <div className="flex flex-col items-center text-center mb-6">
                            <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center mb-4 text-red-500">
                                <Trash2 className="w-6 h-6" />
                            </div>
                            <h2 className="text-xl font-bold mb-2">Delete Project?</h2>
                            <p className="text-sm text-[var(--muted-foreground)]">
                                Are you sure you want to delete <span className="font-semibold text-[var(--foreground)]">{projectToDelete.name}</span>?
                                <br />This action cannot be undone.
                            </p>
                        </div>

                        {projectToDelete.githubRepoUrl && (
                            <div className="mb-6 p-4 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]">
                                <label className="flex items-start gap-3 cursor-pointer">
                                    <div
                                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-all duration-200 ${deleteGithubRepo
                                            ? 'bg-red-500 border-red-500 text-white'
                                            : 'border-[var(--border)] hover:border-red-500/50'
                                            }`}
                                        onClick={() => setDeleteGithubRepo(!deleteGithubRepo)}
                                    >
                                        {deleteGithubRepo && <CheckCircle2 className="w-3.5 h-3.5" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <span className="text-sm font-medium block">Also delete from GitHub</span>
                                        <p className="text-xs text-[var(--muted-foreground)] mt-0.5 min-w-0">
                                            Will remove <span className="font-mono text-[10px] truncate block w-full" title={projectToDelete.githubRepoUrl}>{projectToDelete.githubRepoUrl}</span>
                                        </p>
                                    </div>
                                </label>
                                {deleteGithubRepo && githubStatus.connected && githubStatus.scopes && !githubStatus.scopes.includes('delete_repo') && (
                                    <div className="mt-3 text-[10px] leading-tight text-amber-500 bg-amber-500/10 p-2 rounded border border-amber-500/20">
                                        <strong>Warning:</strong> Your GitHub token lacks the <code>delete_repo</code> scope. This deletion will likely fail remotely.
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex gap-3">
                            <Button
                                variant="ghost"
                                onClick={() => setProjectToDelete(null)}
                                disabled={isDeleting}
                                className="flex-1"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={confirmDelete}
                                disabled={isDeleting}
                                className="flex-1 bg-red-500 hover:bg-red-600 text-white border-0 hover:shadow-lg shadow-red-500/20"
                            >
                                {isDeleting ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin mr-2" /> Deleting...
                                    </>
                                ) : (
                                    'Delete Project'
                                )}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {showCreate && createPortal(
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
                    <div className="glass rounded-3xl p-8 w-full max-w-md animate-scale-in flex flex-col max-h-[85vh] shadow-2xl shadow-black/30">
                        <div className="flex items-center justify-between mb-8">
                            <h2 className="text-xl font-semibold">
                                {createMode === 'new' ? 'Create New Project' : 'Import Existing Project'}
                            </h2>
                            <div className="flex bg-[var(--muted)] rounded-xl p-1">
                                <button
                                    onClick={() => setCreateMode('new')}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${createMode === 'new' ? 'bg-[var(--card)] shadow-sm text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}
                                >
                                    New
                                </button>
                                <button
                                    onClick={() => { setCreateMode('import'); loadGithubRepos(); }}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${createMode === 'import' ? 'bg-[var(--card)] shadow-sm text-[var(--foreground)]' : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'}`}
                                >
                                    Import from GitHub
                                </button>
                            </div>
                        </div>

                        {createMode === 'new' ? (
                            <div className="space-y-4 overflow-y-auto">
                                <div>
                                    <label className="block text-sm font-medium mb-1.5">Project Name</label>
                                    <input
                                        type="text"
                                        value={newProject.name}
                                        onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                                        placeholder="My Awesome App"
                                        className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-ring/20 transition-all duration-200"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1.5">Local Repository Path</label>
                                    <input
                                        type="text"
                                        value={newProject.pathToLocalRepo}
                                        onChange={(e) => setNewProject({ ...newProject, pathToLocalRepo: e.target.value })}
                                        placeholder="/path/to/project"
                                        className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-ring/20 font-mono text-sm transition-all duration-200"
                                    />
                                    <p className="text-xs text-[var(--muted-foreground)] mt-1">
                                        Agent will run &quot;npm init&quot; and install vitest here.
                                    </p>
                                </div>

                                {githubOptionsSection}

                                <div className="flex justify-end gap-2 pt-2">
                                    <Button variant="ghost" onClick={() => setShowCreate(false)} disabled={isCreating}>Cancel</Button>
                                    <Button onClick={handleCreate} className="bg-gradient-to-r from-[var(--primary)] to-[var(--gradient-end)] hover:shadow-lg border-0" disabled={isCreating}>
                                        {isCreating ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                                Creating...
                                            </>
                                        ) : (
                                            <>
                                                <Plus className="w-4 h-4 mr-2" /> Create Project
                                            </>
                                        )}
                                    </Button>
                                </div>

                                {/* Progress Feedback */}
                                {isCreating && creationLog.length > 0 && (
                                    <div className="mt-4 p-4 rounded-xl bg-[var(--muted)]/50 border border-[var(--border)] max-h-[150px] overflow-y-auto">
                                        <div className="space-y-2">
                                            {creationLog.map((log, i) => (
                                                <div key={i} className="flex items-center gap-2 text-xs">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                                                    <span className="font-mono text-[var(--muted-foreground)] opacity-70">
                                                        {new Date(log.timestamp).toLocaleTimeString().split(' ')[0]}
                                                    </span>
                                                    <span className={i === creationLog.length - 1 ? 'text-[var(--foreground)] font-medium' : 'text-[var(--muted-foreground)]'}>
                                                        {log.message}
                                                    </span>
                                                </div>
                                            ))}
                                            <div className="flex items-center gap-2 text-xs animate-pulse opacity-75">
                                                <Loader2 className="w-3 h-3 text-[var(--accent)]" />
                                                <span className="text-[var(--muted-foreground)]">Processing...</span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-6 flex-1 overflow-hidden flex flex-col">
                                <div className="flex items-center justify-between">
                                    <p className="text-sm font-medium text-[var(--muted-foreground)]">
                                        Select a repository to import:
                                    </p>
                                    {githubStatus.connected && (
                                        <div className="flex items-center gap-2 text-xs px-3 py-1 bg-green-500/10 text-green-500 rounded-full border border-green-500/20">
                                            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                                            Connected
                                        </div>
                                    )}
                                </div>

                                {!githubStatus.connected && (
                                    <div className="relative group overflow-hidden rounded-2xl">
                                        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-[var(--primary)]/5 opacity-50"></div>
                                        <div className="flex flex-col items-center justify-center py-12 text-center bg-[var(--surface-elevated)]/50 border border-[var(--border)]/70 backdrop-blur-md relative z-10">
                                            <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-4 relative">
                                                <div className="absolute inset-0 bg-amber-500/20 rounded-full blur-xl animate-pulse"></div>
                                                <AlertCircle className="w-8 h-8 text-amber-500 relative z-10" />
                                            </div>
                                            <h3 className="font-semibold text-lg text-[var(--foreground)] tracking-tight">GitHub Not Connected</h3>
                                            <p className="text-sm text-[var(--muted-foreground)] mb-6 mt-2 px-6 max-w-[300px] text-balance">
                                                Link your GitHub account to directly import and scan your repositories.
                                            </p>
                                            <Link
                                                href="/settings/integrations"
                                                className="group/btn relative px-6 py-2.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] overflow-hidden hover:border-[var(--primary)]/50 hover:shadow-[0_0_20px_rgba(139,92,246,0.15)] transition-all duration-300"
                                            >
                                                <div className="absolute inset-0 bg-gradient-to-r from-[var(--primary)]/10 to-transparent translate-x-[-100%] group-hover/btn:translate-x-0 transition-transform duration-500"></div>
                                                <span className="relative text-sm font-medium text-[var(--foreground)] flex items-center gap-2">
                                                    Go to Integrations <ArrowRight className="w-4 h-4 opacity-70 group-hover/btn:translate-x-1 transition-transform" />
                                                </span>
                                            </Link>
                                        </div>
                                    </div>
                                )}

                                {githubStatus.connected && (
                                    <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                                        {loadingGithubRepos ? (
                                            Array.from({ length: 4 }).map((_, i) => (
                                                <div key={i} className="w-full p-4 rounded-xl bg-[var(--muted)]/20 border border-[var(--border)]/50 animate-pulse flex items-center justify-between">
                                                    <div className="flex gap-4 items-center">
                                                        <div className="w-8 h-8 rounded-full bg-[var(--muted)]/50"></div>
                                                        <div className="space-y-2">
                                                            <div className="h-4 w-32 bg-[var(--muted)]/50 rounded"></div>
                                                            <div className="h-3 w-48 bg-[var(--muted)]/30 rounded"></div>
                                                        </div>
                                                    </div>
                                                    <div className="w-16 h-8 bg-[var(--muted)]/50 rounded-lg"></div>
                                                </div>
                                            ))
                                        ) : githubRepos.length === 0 ? (
                                            <div className="flex flex-col items-center justify-center py-10 text-[var(--muted-foreground)] bg-[var(--muted)]/10 rounded-xl border border-[var(--border)] border-dashed">
                                                <Github className="w-10 h-10 mb-3 opacity-20" />
                                                <p className="text-sm">No repositories found on GitHub.</p>
                                            </div>
                                        ) : (
                                            githubRepos.map((repo) => (
                                                <div
                                                    key={repo.full_name}
                                                    className="relative group w-full p-4 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)]/70 hover:border-[var(--primary)]/40 hover:shadow-[0_4px_20px_rgba(0,0,0,0.1)] transition-all duration-300 transform hover:-translate-y-0.5 overflow-hidden flex items-center justify-between"
                                                >
                                                    <div className="absolute inset-0 bg-gradient-to-r from-[var(--primary)]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                                                    <div className="relative z-10 flex flex-col gap-1.5 min-w-0">
                                                        <div className="font-semibold text-sm flex items-center gap-2.5 text-[var(--foreground)]/90 group-hover:text-[var(--primary)] transition-colors">
                                                            <Github className="w-4 h-4" />
                                                            <span className="truncate">{repo.name}</span>
                                                            {repo.private && (
                                                                <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-400 border border-slate-500/20 uppercase font-bold tracking-wider">Private</span>
                                                            )}
                                                        </div>
                                                        <div className="text-xs text-[var(--muted-foreground)]/70 truncate flex items-center gap-1.5">
                                                            <span>{repo.full_name}</span>
                                                        </div>
                                                    </div>
                                                    <Button
                                                        size="sm"
                                                        onClick={() => handleGithubImport(repo)}
                                                        disabled={isImporting}
                                                        className="relative z-10 bg-[var(--muted)] text-[var(--foreground)] hover:bg-[var(--primary)] hover:text-white border-0 hover:shadow-md transition-all duration-200 min-w-[80px]"
                                                    >
                                                        {isImporting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Import'}
                                                    </Button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}

                                {isImporting && creationStep && (
                                    <div className="mt-2 p-3 rounded-xl bg-[var(--muted)]/50 border border-[var(--border)] text-xs text-center text-[var(--muted-foreground)] animate-pulse flex flex-col items-center gap-2">
                                        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
                                        <span>{creationStep.message}</span>
                                        <span className="text-[10px] opacity-70">This might take a minute while calculating AI description.</span>
                                    </div>
                                )}

                                <div className="flex justify-end pt-2">
                                    <button
                                        onClick={resetModal}
                                        className="px-5 py-2 rounded-xl bg-[var(--muted)] text-[var(--muted-foreground)] font-medium hover:bg-[var(--border)] transition-all duration-200 text-sm"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div key={i} className="h-48 skeleton-shimmer" />
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {projects.map((project) => (
                        <ProjectCard
                            key={project.id}
                            project={project}
                            onDelete={() => handleDeleteClick(project)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
