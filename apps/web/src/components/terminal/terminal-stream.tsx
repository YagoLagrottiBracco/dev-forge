'use client';

import { useEffect, useRef, useState } from 'react';
import { getSocket, joinTaskRoom, leaveTaskRoom } from '@/lib/socket';
import { Terminal as TerminalIcon, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LogEntry {
    timestamp: string;
    node: string;
    level: 'info' | 'warn' | 'error' | 'debug';
    message: string;
}

interface TerminalStreamProps {
    taskId: string;
}

export function TerminalStream({ taskId }: TerminalStreamProps) {
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [connected, setConnected] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const socket = getSocket();

        socket.on('connect', () => setConnected(true));
        socket.on('disconnect', () => setConnected(false));

        joinTaskRoom(taskId);

        socket.on('agent:log', (data: { taskId: string; entry: LogEntry }) => {
            if (data.taskId === taskId) {
                setLogs((prev) => [...prev, data.entry]);
            }
        });

        return () => {
            leaveTaskRoom(taskId);
            socket.off('agent:log');
        };
    }, [taskId]);

    // Auto-scroll to bottom
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [logs]);

    const nodeColors: Record<string, string> = {
        architect: 'text-amber-400',
        coder: 'text-blue-400',
        qa_vision: 'text-orange-400',
        system: 'text-purple-400',
    };

    return (
        <div className="glass rounded-xl overflow-hidden">
            {/* Terminal Header */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-[#1a1a1a] border-b border-[var(--border)]">
                <div className="flex items-center gap-2">
                    <TerminalIcon className="w-4 h-4 text-[var(--muted-foreground)]" />
                    <span className="text-sm font-medium">Agent Terminal</span>
                </div>
                <div className="flex items-center gap-2">
                    <Circle
                        className={cn(
                            'w-2.5 h-2.5',
                            connected ? 'fill-green-500 text-green-500' : 'fill-red-500 text-red-500',
                        )}
                    />
                    <span className="text-xs text-[var(--muted-foreground)]">
                        {connected ? 'Connected' : 'Disconnected'}
                    </span>
                </div>
            </div>

            {/* Terminal Body */}
            <div
                ref={scrollRef}
                className="terminal p-4 h-[400px] overflow-y-auto"
            >
                {logs.length === 0 ? (
                    <div className="text-center py-12 text-[var(--muted-foreground)]">
                        <TerminalIcon className="w-8 h-8 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">Waiting for agent output...</p>
                        <p className="text-xs mt-1">Logs will appear here in real-time</p>
                    </div>
                ) : (
                    logs.map((log, i) => (
                        <div key={i} className={`terminal-line-${log.level} flex gap-2 py-0.5`}>
                            <span className="text-[var(--muted-foreground)] text-xs w-[70px] shrink-0">
                                {new Date(log.timestamp).toLocaleTimeString()}
                            </span>
                            <span className={cn('text-xs w-[80px] shrink-0 font-medium', nodeColors[log.node] || 'text-gray-400')}>
                                [{log.node}]
                            </span>
                            <span className="text-xs">{log.message}</span>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
