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

    useEffect(() => { load(); }, []);

    const handleCreate = async () => {
        if (!newProject.name || !newProject.pathToLocalRepo) return;
        try {
            await api.projects.create(newProject);
            addNotification('success', 'Project Created', `Project "${newProject.name}" created successfully`, `/projects`);
            setNewProject({ name: '', pathToLocalRepo: '' });
            setShowCreate(false);
            load();
        } catch (error) {
            addNotification('error', 'Creation Failed', 'Failed to create project');
        }
    };

    const handleImport = async (proj: { name: string; path: string }) => {
        try {
            await api.projects.import({ name: proj.name, pathToLocalRepo: proj.path });
            addNotification('success', 'Project Imported', `Project "${proj.name}" imported successfully`);
            setShowCreate(false);
            load();
        } catch (error) {
            addNotification('error', 'Import Failed', 'Failed to import project');
        }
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
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="glass rounded-2xl p-6 w-full max-w-md mx-4 animate-fade-in flex flex-col max-h-[85vh]">
                        <div className="flex items-center justify-between mb-4">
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
                                        placeholder="/path/to/project"
                                        className="w-full px-3 py-2.5 rounded-lg bg-[var(--muted)] border border-[var(--border)] focus:border-[var(--accent)] focus:outline-none font-mono text-sm transition-colors"
                                    />
                                    <p className="text-xs text-[var(--muted-foreground)] mt-1">
                                        Agent will run &quot;npm init&quot; and install vitest here.
                                    </p>
                                </div>
                                <div className="flex gap-3 pt-2">
                                    <button
                                        onClick={handleCreate}
                                        className="flex-1 py-2.5 rounded-lg bg-[var(--primary)] text-white font-medium hover:opacity-90 transition-opacity"
                                    >
                                        Create Project
                                    </button>
                                    <button
                                        onClick={() => setShowCreate(false)}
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
                                <div className="flex justify-end pt-2">
                                    <button
                                        onClick={() => setShowCreate(false)}
                                        className="px-4 py-2 rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] font-medium hover:bg-[var(--border)] transition-colors text-sm"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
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
