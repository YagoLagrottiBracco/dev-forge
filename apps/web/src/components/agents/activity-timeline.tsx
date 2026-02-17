import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { History, CheckCircle2, XCircle, PlayCircle, Clock } from "lucide-react";
import { api } from "@/lib/api";
import { useEffect, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";

export function ActivityTimeline() {
    const [activities, setActivities] = useState<any[]>([]);

    useEffect(() => {
        api.tasks.list().then((tasks) => {
            // Mock activity from tasks
            const sorted = tasks.sort((a: any, b: any) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
            setActivities(sorted.slice(0, 10));
        });
    }, []);

    return (
        <Card className="h-64 flex flex-col">
            <CardHeader className="py-2 px-4 border-b">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <History className="w-4 h-4" /> Recent Activity
                </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 p-0 overflow-hidden">
                <ScrollArea className="h-full">
                    <div className="p-4 space-y-4">
                        {activities.map((task, i) => (
                            <div key={task.id} className="flex gap-3 relative pb-4 last:pb-0">
                                {i !== activities.length - 1 && (
                                    <div className="absolute left-[9px] top-6 bottom-0 w-px bg-border" />
                                )}
                                <div className="mt-0.5">
                                    {task.status === 'DONE' ? <CheckCircle2 className="w-5 h-5 text-green-500" /> :
                                        task.status === 'FAILED' ? <XCircle className="w-5 h-5 text-red-500" /> :
                                            task.status === 'TODO' ? <Clock className="w-5 h-5 text-muted-foreground" /> :
                                                <PlayCircle className="w-5 h-5 text-blue-500" />}
                                </div>
                                <div className="space-y-0.5">
                                    <p className="text-xs font-medium line-clamp-1">{task.title}</p>
                                    <p className="text-[10px] text-muted-foreground flex items-center gap-2">
                                        <span>{new Date(task.updatedAt).toLocaleTimeString()}</span>
                                        <span>•</span>
                                        <span className="capitalize">{task.status.toLowerCase().replace('_', ' ')}</span>
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    );
}
