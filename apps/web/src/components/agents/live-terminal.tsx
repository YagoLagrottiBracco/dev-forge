'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Terminal, Maximize2, Minimize2, Trash2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';

interface LogEntry {
    timestamp: string;
    level: string;
    message: string;
    runId?: string;
}

export function LiveTerminal() {
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [expanded, setExpanded] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const socketRef = useRef<Socket | null>(null);

    useEffect(() => {
        // Connect to socket
        const socket = io('http://localhost:4000', {
            transports: ['websocket'],
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            console.log('Terminal connected to socket');
            setLogs(prev => [...prev, { timestamp: new Date().toISOString(), level: 'info', message: 'Connected to Agent Gateway...' }]);
        });

        // Listen for agent logs
        socket.on('agent.log', (data: any) => {
            const entry: LogEntry = {
                timestamp: new Date().toISOString(),
                level: data.level || 'info',
                message: typeof data === 'string' ? data : data.message || JSON.stringify(data),
                runId: data.runId
            };
            setLogs(prev => [...prev.slice(-100), entry]); // Keep last 100
        });

        // Listen for task updates too?
        socket.on('task.updated', (data: any) => {
            const entry: LogEntry = {
                timestamp: new Date().toISOString(),
                level: 'system',
                message: `Task ${data.id} updated: ${data.status}`,
            };
            setLogs(prev => [...prev.slice(-100), entry]);
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    // Auto-scroll
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [logs]);

    return (
        <Card className={`h-full flex flex-col bg-black border-zinc-800 transition-all duration-300 ${expanded ? 'fixed inset-4 z-50' : ''}`}>
            <CardHeader className="py-3 px-4 border-b border-zinc-800 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-mono text-green-500 flex items-center gap-2">
                    <Terminal className="w-4 h-4" />
                    Live Stream
                </CardTitle>
                <div className="flex gap-2">
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-zinc-500 hover:text-white" onClick={() => setLogs([])}>
                        <Trash2 className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-zinc-500 hover:text-white" onClick={() => setExpanded(!expanded)}>
                        {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="flex-1 p-0 overflow-hidden font-mono text-xs relative">
                <div ref={scrollRef} className="h-full overflow-y-auto p-4 space-y-1">
                    {logs.length === 0 && <div className="text-zinc-600 italic">Waiting for signal...</div>}
                    {logs.map((log, i) => (
                        <div key={i} className="flex gap-2 break-all hover:bg-white/5 px-1 py-0.5 rounded">
                            <span className="text-zinc-500 shrink-0">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                            <span className={
                                log.level === 'error' ? 'text-red-500' :
                                    log.level === 'warn' ? 'text-yellow-500' :
                                        log.level === 'system' ? 'text-blue-400' :
                                            'text-zinc-300'
                            }>
                                {log.runId && <span className="text-purple-400 mr-1">[{log.runId.slice(-4)}]</span>}
                                {log.message}
                            </span>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}
