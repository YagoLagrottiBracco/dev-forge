import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { api } from "@/lib/api";
import { ListTodo, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";

export function TaskQueue() {
    const [tasks, setTasks] = useState<any[]>([]);

    useEffect(() => {
        // Fetch tasks and filter for TODO
        api.tasks.list().then(allTasks => {
            setTasks(allTasks.filter((t: any) => t.status === 'TODO').slice(0, 5));
        });
    }, []);

    return (
        <Card className="flex-1 flex flex-col">
            <CardHeader className="py-3 px-4 border-b">
                <CardTitle className="text-sm font-medium flex items-center justify-between">
                    <span className="flex items-center gap-2">
                        <ListTodo className="w-4 h-4" /> Priority Queue
                    </span>
                    <Badge variant="secondary" className="text-xs">{tasks.length} Pending</Badge>
                </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 p-0 overflow-hidden">
                <div className="divide-y divide-border">
                    {tasks.length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">Queue is empty.</div>
                    ) : (
                        tasks.map((task) => (
                            <div key={task.id} className="p-3 hover:bg-muted/50 transition-colors flex items-center justify-between group">
                                <div className="space-y-0.5">
                                    <div className="text-sm font-medium line-clamp-1">{task.title}</div>
                                    <div className="text-xs text-muted-foreground flex items-center gap-2">
                                        <span className={
                                            task.priority === 'HIGH' ? 'text-red-400' :
                                                task.priority === 'MEDIUM' ? 'text-yellow-400' : 'text-blue-400'
                                        }>
                                            {task.priority || 'MEDIUM'}
                                        </span>
                                        <span>•</span>
                                        <span>{task.project?.name || 'Unknown Project'}</span>
                                    </div>
                                </div>
                                <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 h-6 w-6">
                                    <ArrowRight className="w-4 h-4" />
                                </Button>
                            </div>
                        ))
                    )}
                </div>
            </CardContent>
        </Card>
    );
}


