import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Bot, Cpu, Layers, PlayCircle, StopCircle } from "lucide-react";

interface AgentRun {
    id: string;
    taskId: string;
    status: string;
    currentNode: string;
    stepsCompleted: number;
    startedAt: string;
    task: {
        title: string;
        project: {
            name: string;
        }
    }
}

export function ActiveAgentsCard({ data }: { data: AgentRun[] }) {
    if (!data || data.length === 0) {
        return (
            <Card className="h-full border-dashed border-2 flex items-center justify-center p-6 bg-muted/50 rounded-2xl">
                <div className="text-center text-muted-foreground">
                    <Bot className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No active agents running.</p>
                </div>
            </Card>
        );
    }

    return (
        <Card className="h-full bg-gradient-to-br from-card to-background border-primary/20">
            <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                    <Cpu className="w-5 h-5 text-primary animate-pulse" />
                    Active Neural Units
                    <Badge variant="outline" className="ml-auto bg-primary/10 text-primary">
                        {data.length} Running
                    </Badge>
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {data.map((run) => (
                    <div key={run.id} className="p-4 rounded-xl border border-[var(--border)] bg-card/50 hover:bg-card/80 hover:shadow-sm transition-all duration-200 group">
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <h3 className="font-medium text-sm text-foreground/90">{run.task.project.name}</h3>
                                <p className="text-xs text-muted-foreground">{run.task.title}</p>
                            </div>
                            <Badge variant={run.status === 'RUNNING' ? 'default' : 'secondary'} className="animate-fade-in">
                                {run.status}
                            </Badge>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-muted-foreground">
                                <span className="flex items-center gap-1">
                                    <Layers className="w-3 h-3" />
                                    Phase: <span className="text-foreground font-mono">{run.currentNode || 'Initializing'}</span>
                                </span>
                                <span>Steps: {run.stepsCompleted}</span>
                            </div>
                            <Progress value={Math.min((run.stepsCompleted / 10) * 100, 100)} className="h-1.5" />
                        </div>
                    </div>
                ))}
            </CardContent>
        </Card>
    );
}
