import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import {
    FolderKanban, Trash2, ExternalLink, GitBranch,
    Activity, Play, Square, Terminal, MoreVertical
} from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";

export function ProjectCard({ project, onDelete }: { project: any, onDelete: (id: string) => void }) {
    const [techStack, setTechStack] = useState<string[]>([]);
    const [gitStatus, setGitStatus] = useState<any>(null);
    const [health, setHealth] = useState<any>(null);
    const [devServer, setDevServer] = useState<{ status: string, pid?: number }>({ status: 'stopped' });
    const [quickTask, setQuickTask] = useState('');
    const [isCreating, setIsCreating] = useState(false);

    useEffect(() => {
        // Load enriched data
        api.projects.getTechStack(project.id).then(setTechStack);
        api.projects.getGitStatus(project.id).then(setGitStatus);
        api.projects.getHealth(project.id).then(setHealth);
    }, [project.id]);

    const handleQuickTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!quickTask.trim()) return;
        try {
            setIsCreating(true);
            await api.tasks.create({
                title: quickTask,
                projectId: project.id,
                description: 'Created via Quick Task',
                priority: 'MEDIUM',
                status: 'TODO'
            });
            toast.success("Task created!");
            setQuickTask('');
        } catch {
            toast.error("Failed to create task");
        } finally {
            setIsCreating(false);
        }
    };

    const toggleDevServer = async () => {
        const action = devServer.status === 'started' ? 'stop' : 'start';
        try {
            const res = await api.projects.controlDevServer(project.id, action);
            setDevServer({ status: res.status, pid: res.pid });
            toast.success(`Dev Server ${res.status}`);
        } catch {
            toast.error("Failed to toggle dev server");
        }
    };

    return (
        <Card className="flex flex-col h-full group transition-all duration-200 hover:border-[var(--accent)]/40 hover:shadow-lg hover:shadow-purple-500/5">
            <CardHeader className="pb-3 pt-4 px-4">
                <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                        <FolderKanban className="w-5 h-5 text-[var(--accent)]" />
                        <div>
                            <CardTitle className="text-base font-semibold">{project.name}</CardTitle>
                            <p className="text-xs text-[var(--muted-foreground)] font-mono truncate max-w-[150px]">
                                {gitStatus?.current || 'Scanning...'}
                            </p>
                        </div>
                    </div>
                    {/* Tech Stack Icons (Mock/Text for now) */}
                    <div className="flex gap-1">
                        {techStack.slice(0, 3).map(Tech => (
                            <Badge key={Tech} variant="outline" className="text-[10px] px-1 py-0 h-5">
                                {Tech}
                            </Badge>
                        ))}
                        {techStack.length > 3 && <Badge variant="outline" className="text-[10px] px-1 py-0 h-5">+{techStack.length - 3}</Badge>}
                    </div>
                </div>
            </CardHeader>

            <CardContent className="flex-1 pb-2 px-4 space-y-4">
                {/* Stats Row */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-[var(--muted)]/50 p-2.5 rounded-xl flex flex-col items-center">
                        <span className="text-[var(--muted-foreground)]">Health</span>
                        <div className="flex items-center gap-1 font-bold text-green-500">
                            <Activity className="w-3 h-3" /> {health?.score || '-'}%
                        </div>
                    </div>
                    <div className="bg-[var(--muted)]/50 p-2.5 rounded-xl flex flex-col items-center">
                        <span className="text-[var(--muted-foreground)]">Dev Server</span>
                        <button onClick={toggleDevServer} className={`flex items-center gap-1 font-bold ${devServer.status === 'started' ? 'text-green-500 animate-pulse' : 'text-[var(--muted-foreground)] hover:text-white'}`}>
                            {devServer.status === 'started' ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                            {devServer.status === 'started' ? 'ON' : 'OFF'}
                        </button>
                    </div>
                </div>

                {/* Progress */}
                <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-[var(--muted-foreground)]">
                        <span>Tasks Progress</span>
                        <span>{project._count?.tasks || 0} items</span>
                    </div>
                    <Progress value={45} className="h-1" />
                </div>

                {/* Quick Task */}
                <form onSubmit={handleQuickTask} className="flex gap-2">
                    <Input
                        value={quickTask}
                        onChange={e => setQuickTask(e.target.value)}
                        placeholder="Add quick task..."
                        disabled={isCreating}
                    />
                    <Button type="submit" size="icon" variant="ghost" className="h-7 w-7" disabled={isCreating}>
                        {isCreating ? <div className="w-3 h-3 border-2 border-[var(--active)] border-t-transparent rounded-full animate-spin" /> : <Plus className="w-3 h-3" />}
                    </Button>
                </form>
            </CardContent>

            <CardFooter className="pt-2 pb-3 px-4 border-t border-[var(--border)] flex justify-between bg-[var(--muted)]/10 rounded-b-2xl">
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" asChild>
                    <Link href={`/projects/${project.id}`}>
                        <ExternalLink className="w-3 h-3" /> Open Board
                    </Link>
                </Button>
                <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-[var(--muted-foreground)] hover:text-white">
                        <Terminal className="w-3 h-3" />
                    </Button>
                    <Button
                        variant="ghost" size="icon"
                        className="h-7 w-7 text-[var(--muted-foreground)] hover:text-destructive"
                        onClick={() => onDelete(project.id)}
                    >
                        <Trash2 className="w-3 h-3" />
                    </Button>
                </div>
            </CardFooter>
        </Card>
    );
}
import { Plus } from "lucide-react";
