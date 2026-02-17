import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import { Settings, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export function AgentConfig() {
    const [projects, setProjects] = useState<any[]>([]);
    const [selectedProject, setSelectedProject] = useState<string>('');
    const [config, setConfig] = useState<any>({});
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        api.projects.list().then(setProjects);
    }, []);

    const loadConfig = async (projectId: string) => {
        const project = projects.find(p => p.id === projectId);
        if (project?.agentConfig) {
            setConfig(project.agentConfig);
        } else {
            // Defaults
            setConfig({
                architectModel: 'deepseek-r1:70b',
                coderModel: 'qwen2.5-coder:32b',
                visionModel: 'llava:34b',
                architectTemp: 0.7,
                coderTemp: 0.1
            });
        }
        setSelectedProject(projectId);
    };

    const handleSave = async () => {
        if (!selectedProject) return;
        setLoading(true);
        try {
            await api.agents.updateConfig(selectedProject, config);
            toast.success("Agent configuration updated");
        } catch (e) {
            toast.error("Failed to save config");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card className="flex-1 flex flex-col bg-card/50">
            <CardHeader className="py-3 px-4 border-b">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Settings className="w-4 h-4" /> Agent Configuration
                </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4 overflow-y-auto">
                <div className="space-y-2">
                    <Label>Target Project</Label>
                    <Select onValueChange={loadConfig} value={selectedProject}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select Project" />
                        </SelectTrigger>
                        <SelectContent>
                            {projects.map(p => (
                                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label className="text-xs">Architect Model</Label>
                        <Input
                            value={config.architectModel || ''}
                            onChange={e => setConfig({ ...config, architectModel: e.target.value })}
                            className="h-8 text-xs"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label className="text-xs">Architect Temp</Label>
                        <Input
                            type="number" step="0.1"
                            value={config.architectTemp || 0}
                            onChange={e => setConfig({ ...config, architectTemp: parseFloat(e.target.value) })}
                            className="h-8 text-xs"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label className="text-xs">Coder Model</Label>
                        <Input
                            value={config.coderModel || ''}
                            onChange={e => setConfig({ ...config, coderModel: e.target.value })}
                            className="h-8 text-xs"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label className="text-xs">Coder Temp</Label>
                        <Input
                            type="number" step="0.1"
                            value={config.coderTemp || 0}
                            onChange={e => setConfig({ ...config, coderTemp: parseFloat(e.target.value) })}
                            className="h-8 text-xs"
                        />
                    </div>
                </div>

                <Button className="w-full" size="sm" onClick={handleSave} disabled={loading || !selectedProject}>
                    <Save className="w-4 h-4 mr-2" /> Save Config
                </Button>
            </CardContent>
        </Card>
    );
}
