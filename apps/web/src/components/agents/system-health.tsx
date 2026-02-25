import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, Server, Database, Zap } from "lucide-react";

interface SystemHealthData {
    cpuUsage: number; // load avg
    memoryUsage: {
        total: number;
        free: number;
        used: number;
    };
    uptime: number;
    activeAgents: number;
}

export function SystemHealth({ data }: { data: SystemHealthData }) {
    if (!data) return <div className="h-full skeleton-shimmer" />;

    const memPercent = (data.memoryUsage.used / data.memoryUsage.total) * 100;
    const loadColor = data.cpuUsage > 2 ? 'text-red-500' : data.cpuUsage > 1 ? 'text-yellow-500' : 'text-green-500';

    return (
        <Card className="bg-card/50 backdrop-blur border-border/50">
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <Server className="w-4 h-4" /> System Vitals
                </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">CPU Load</p>
                    <div className={`text-2xl font-mono font-bold ${loadColor}`}>
                        {data.cpuUsage.toFixed(2)}
                    </div>
                    <Activity className={`w-10 h-6 ${loadColor} opacity-20`} />
                </div>

                <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Memory</p>
                    <div className="text-2xl font-mono font-bold text-blue-500">
                        {Math.round(memPercent)}%
                    </div>
                    <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-blue-500 to-blue-400 transition-all duration-500 rounded-full"
                            style={{ width: `${memPercent}%` }}
                        />
                    </div>
                </div>

                <div className="col-span-2 pt-2 border-t flex justify-between items-center">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Zap className="w-3 h-3 text-yellow-500" />
                        Uptime: {(data.uptime / 3600).toFixed(1)}h
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Database className="w-3 h-3 text-purple-500" />
                        RAM: {(data.memoryUsage.used / 1024 / 1024 / 1024).toFixed(1)}GB / {(data.memoryUsage.total / 1024 / 1024 / 1024).toFixed(0)}GB
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
