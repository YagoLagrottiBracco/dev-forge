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
} from 'lucide-react';
import { toast } from 'sonner';
import { useNotifications } from '@/context/notification-context';
import { ProjectCard } from '@/components/projects/project-card';

export default function ProjectsPage() {
    const [projects, setProjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const { addNotification } = useNotifications();
    const [showCreate, setShowCreate] = useState(false);
    const [createMode, setCreateMode] = useState<'new' | 'import'>('new');
    const [availableProjects, setAvailableProjects] = useState<any[]>([]);
    const [loadingAvailable, setLoadingAvailable] = useState(false);
    const [newProject, setNewProject] = useState({ name: '', pathToLocalRepo: '' });

    // GitHub options (shared between new and import)
    const [createGithubRepo, setCreateGithubRepo] = useState(false);
    const [isPrivate, setIsPrivate] = useState(true);
    const [generateReadme, setGenerateReadme] = useState(true);
    const [githubStatus, setGithubStatus] = useState<{ connected: boolean; username: string | null }>({
        connected: false,
        username: null,
    });

    const load = () => {
        api.projects.list()
            .then(setProjects)
            .catch(err => {
                console.error('Failed to load projects:', err);
                addNotification('error', 'Error', `Failed to load data: ${err.message}`);
            })
            .finally(() => setLoading(false));
    };

    const loadAvailable = () => {
        setLoadingAvailable(true);
        api.projects.listAvailable()
            .then(setAvailableProjects)
            .finally(() => setLoadingAvailable(false));
    };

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
        try {
            await api.projects.create({
                ...newProject,
                createGithubRepo,
                isPrivate,
                generateReadme,
            });
            addNotification('success', 'Project Created', `Project "${newProject.name}" created successfully`, `/projects`);
            resetModal();
            load();
        } catch (error) {
            addNotification('error', 'Creation Failed', 'Failed to create project');
        }
    };

    const handleImport = async (proj: { name: string; path: string }) => {
        try {
            await api.projects.import({
                name: proj.name,
                pathToLocalRepo: proj.path,
                createGithubRepo,
                isPrivate,
                generateReadme,
            });
            addNotification('success', 'Project Imported', `Project "${proj.name}" imported successfully`);
            resetModal();
            load();
        } catch (error) {
            addNotification('error', 'Import Failed', 'Failed to import project');
        }
    };

    const resetModal = () => {
        setShowCreate(false);
        setNewProject({ name: '', pathToLocalRepo: '' });
        setCreateGithubRepo(false);
        setIsPrivate(true);
        setGenerateReadme(true);
    };

    const handleDelete = async (id: string) => {
        if (confirm('Delete this project and all its tasks?')) {
            try {
                await api.projects.delete(id);
                addNotification('success', 'Project Deleted', 'Project and its tasks were deleted');
                load();
            } catch (error) {
                addNotification('error', 'Deletion Failed', 'Failed to delete project');
            }
        }
    };

    // --- GitHub Options Section (shared between New & Import) ---
    const githubOptionsSection = (
        <div className="border border-[var(--border)] rounded-xl p-4 space-y-4 bg-[var(--muted)]/20">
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
                            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-medium transition-all border ${isPrivate
                                    ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                                    : 'border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--accent)]'
                                }`}
                        >
                            <Lock className="w-3.5 h-3.5" />
                            Private
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsPrivate(false)}
                            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-medium transition-all border ${!isPrivate
                                    ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                                    : 'border-[var(--border)] text-[var(--muted-foreground)] hover:border-[var(--accent)]'
                                }`}
                        >
                            <Globe className="w-3.5 h-3.5" />
                            Public
                        </button>
                    </div>

                    <label className="flex items-center gap-3 cursor-pointer group">
                        <div
                            className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${generateReadme
                                    ? 'bg-[var(--primary)] border-[var(--primary)]'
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

            {/* Create / Import Modal */}
            {showCreate && createPortal(
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                    <div className="glass rounded-2xl p-8 w-full max-w-md animate-fade-in flex flex-col max-h-[85vh] shadow-2xl">
                        <div className="flex items-center justify-between mb-8">
                            <h2 className="text-xl font-semibold">
                                {createMode === 'new' ? 'Create New Project' : 'Import Existing Project'}
                            </h2>
                            <div className="flex bg-[var(--muted)] rounded-lg p-1">
                                <button
                                    onClick={() => setCreateMode('new')}
                                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${createMode === 'new' ? 'bg-[var(--card)] shadow-sm' : 'text-[var(--muted-foreground)]'}`}
                                >
                                    New
                                </button>
                                <button
                                    onClick={() => { setCreateMode('import'); loadAvailable(); }}
                                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${createMode === 'import' ? 'bg-[var(--card)] shadow-sm' : 'text-[var(--muted-foreground)]'}`}
                                >
                                    Import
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
                                        className="w-full px-3 py-2.5 rounded-lg bg-[var(--muted)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none transition-colors"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1.5">Local Repository Path</label>
                                    <input
                                        type="text"
                                        value={newProject.pathToLocalRepo}
                                        onChange={(e) => setNewProject({ ...newProject, pathToLocalRepo: e.target.value })}
                                        placeholder="/path/to/project"
                                        className="w-full px-3 py-2.5 rounded-lg bg-[var(--muted)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none font-mono text-sm transition-colors"
                                    />
                                    <p className="text-xs text-[var(--muted-foreground)] mt-1">
                                        Agent will run &quot;npm init&quot; and install vitest here.
                                    </p>
                                </div>

                                {githubOptionsSection}

                                <div className="flex gap-3 pt-2">
                                    <button
                                        onClick={handleCreate}
                                        className="flex-1 py-2.5 rounded-lg bg-[var(--primary)] text-white font-medium hover:opacity-90 transition-opacity"
                                    >
                                        Create Project
                                    </button>
                                    <button
                                        onClick={resetModal}
                                        className="flex-1 py-2.5 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] font-medium hover:bg-[var(--border)] transition-colors"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
                                <p className="text-sm text-[var(--muted-foreground)]">
                                    Select a folder from the projects directory to import:
                                </p>
                                <div className="flex-1 overflow-y-auto space-y-2 border border-[var(--border)] rounded-lg p-2 bg-[var(--muted)]/30">
                                    {loadingAvailable ? (
                                        <div className="text-center py-8 text-[var(--muted-foreground)] animate-pulse">Scanning folders...</div>
                                    ) : availableProjects.length === 0 ? (
                                        <div className="text-center py-8 text-[var(--muted-foreground)]">No unimported projects found.</div>
                                    ) : (
                                        availableProjects.map((proj) => (
                                            <button
                                                key={proj.path}
                                                onClick={() => handleImport(proj)}
                                                className="w-full flex items-center justify-between p-3 rounded-lg bg-[var(--card)] border border-[var(--border)] hover:border-[var(--accent)] transition-colors text-left group"
                                            >
                                                <div>
                                                    <p className="font-medium text-sm">{proj.name}</p>
                                                    <p className="text-xs text-[var(--muted-foreground)] font-mono truncate max-w-[250px]">{proj.path}</p>
                                                </div>
                                                <Plus className="w-4 h-4 text-[var(--muted-foreground)] group-hover:text-[var(--accent)]" />
                                            </button>
                                        ))
                                    )}
                                </div>

                                {githubOptionsSection}

                                <div className="flex justify-end pt-2">
                                    <button
                                        onClick={resetModal}
                                        className="px-4 py-2 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] font-medium hover:bg-[var(--border)] transition-colors text-sm"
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
                        <div key={i} className="h-48 rounded-xl bg-[var(--muted)] animate-pulse" />
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {projects.map((project) => (
                        <ProjectCard
                            key={project.id}
                            project={project}
                            onDelete={handleDelete}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
