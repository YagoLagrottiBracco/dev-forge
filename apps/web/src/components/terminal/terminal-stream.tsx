'use client';

import { useEffect, useRef, useState } from 'react';
import { getSocket, joinTaskRoom, leaveTaskRoom } from '@/lib/socket';
import { api } from '@/lib/api';
import { Terminal as TerminalIcon, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LogEntry {
    timestamp: string;
    node: string;
    level: 'info' | 'warn' | 'error' | 'debug';
    message: string;
    historical?: boolean;
}

interface TerminalStreamProps {
    taskId: string;
}

export function TerminalStream({ taskId }: TerminalStreamProps) {
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [connected, setConnected] = useState(false);
    const [historyLoaded, setHistoryLoaded] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    // Load historical logs from DB on mount
    useEffect(() => {
        const loadHistory = async () => {
            try {
                const runs = await api.tasks.getRuns(taskId);
                const historicalLogs: LogEntry[] = [];
                // Runs are ordered desc, reverse to get chronological order
                for (const run of [...runs].reverse()) {
                    const runLogs = Array.isArray(run.logs) ? run.logs : [];
                    for (const log of runLogs) {
                        historicalLogs.push({ ...log, historical: true });
                    }
                }
                setLogs(historicalLogs);
                setHistoryLoaded(true);
            } catch {
                setHistoryLoaded(true);
            }
        };
        loadHistory();
    }, [taskId]);

    // Stream new logs via WebSocket
    useEffect(() => {
        const socket = getSocket();

        socket.on('connect', () => setConnected(true));
        socket.on('disconnect', () => setConnected(false));

        joinTaskRoom(taskId);

        socket.on('agent:log', (data: { taskId: string; entry: LogEntry }) => {
            if (data.taskId === taskId) {
                setLogs((prev) => [...prev, { ...data.entry, historical: false }]);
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

    const levelIcons: Record<string, string> = {
        info: '●',
        warn: '▲',
        error: '✖',
        debug: '◆',
    };

    const levelColors: Record<string, string> = {
        info: 'text-blue-400',
        warn: 'text-yellow-400',
        error: 'text-red-400',
        debug: 'text-gray-400',
    };

    return (
        <div className="glass rounded-xl overflow-hidden">
            {/* Terminal Header */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-[#1a1a1a] border-b border-[var(--border)]">
                <div className="flex items-center gap-2">
                    <TerminalIcon className="w-4 h-4 text-[var(--muted-foreground)]" />
                    <span className="text-sm font-medium">Agent Terminal</span>
                    {logs.some(l => l.historical) && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)]">
                            {logs.filter(l => l.historical).length} historical
                        </span>
                    )}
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
                        <p className="text-sm">
                            {historyLoaded ? 'No agent logs yet' : 'Loading log history...'}
                        </p>
                        <p className="text-xs mt-1">Logs will appear here in real-time</p>
                    </div>
                ) : (
                    logs.map((log, i) => (
                        <div
                            key={i}
                            className={cn(
                                'flex gap-2 py-0.5 transition-opacity',
                                log.historical ? 'opacity-60' : 'opacity-100',
                            )}
                        >
                            <span className="text-[var(--muted-foreground)] text-xs w-[75px] shrink-0 font-mono">
                                {new Date(log.timestamp).toLocaleTimeString()}
                            </span>
                            <span className={cn('text-xs w-[14px] shrink-0', levelColors[log.level] || 'text-gray-400')}>
                                {levelIcons[log.level] || '●'}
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
