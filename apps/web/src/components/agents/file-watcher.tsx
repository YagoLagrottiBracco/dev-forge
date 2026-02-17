import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileCode, Eye } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useEffect, useState } from "react";
import { getSocket } from "@/lib/socket";

export function FileWatcher() {
    const [files, setFiles] = useState<{ name: string, time: string, type: 'mod' | 'auth' }[]>([]);

    useEffect(() => {
        // Mock socket listener for file changes (derived from logs for now)
        const socket = getSocket();

        const handleLog = (data: any) => {
            const msg = typeof data === 'string' ? data : data.message || '';
            // Simple heuristic to catch file operations in logs
            if (msg.includes('Files modified:') || msg.includes('Generated') || msg.includes('Updated')) {
                setFiles(prev => [{
                    name: msg.slice(0, 50), // Truncate
                    time: new Date().toLocaleTimeString(),
                    type: 'mod'
                }, ...prev.slice(0, 20)]);
            }
        };

        socket.on('agent.log', handleLog);
        return () => {
            socket.off('agent.log', handleLog);
        }
    }, []);

    return (
        <Card className="h-64 flex flex-col">
            <CardHeader className="py-2 px-4 border-b">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Eye className="w-4 h-4" /> File Watcher
                </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 p-0 overflow-hidden">
                <ScrollArea className="h-full">
                    <div className="p-2 space-y-1">
                        {files.length === 0 && <div className="p-4 text-xs text-muted-foreground text-center">No file changes detected yet.</div>}
                        {files.map((file, i) => (
                            <div key={i} className="flex items-center gap-2 text-xs p-1.5 hover:bg-muted/50 rounded">
                                <FileCode className="w-3 h-3 text-blue-400" />
                                <span className="font-mono text-muted-foreground">{file.time}</span>
                                <span className="truncate">{file.name}</span>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    );
}
