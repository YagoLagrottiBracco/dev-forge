'use client';

import { useEffect, useState, useRef } from 'react';
import { getSocket, joinTaskRoom, leaveTaskRoom } from '@/lib/socket';
import { Terminal, Maximize2, Minimize2, X, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';
import { createPortal } from 'react-dom';

interface AgentTerminalProps {
    taskId: string;
    taskTitle: string;
    nodeStatus: string; // The current phase e.g. ARCHITECTING
}

export function AgentTerminal({ taskId, taskTitle, nodeStatus }: AgentTerminalProps) {
    const [thoughts, setThoughts] = useState<string>('');
    const [isMinimized, setIsMinimized] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        // Reset thoughts when task changes
        setThoughts('');

        joinTaskRoom(taskId);
        const socket = getSocket();

        const handleThought = (payload: any) => {
            if (payload.taskId === taskId) {
                setThoughts(prev => prev + payload.token);
            }
        };

        const handleLog = (payload: any) => {
            if (payload.taskId === taskId) {
                setThoughts(prev => prev + `\n\n> [${payload.entry.level.toUpperCase()}] ${payload.entry.message}\n\n`);
            }
        };

        socket.on('AGENT_THOUGHT', handleThought);
        socket.on('AGENT_LOG', handleLog);

        return () => {
            socket.off('AGENT_THOUGHT', handleThought);
            socket.off('AGENT_LOG', handleLog);
            leaveTaskRoom(taskId);
        };
    }, [taskId]);

    // Auto-scroll to bottom
    useEffect(() => {
        if (scrollRef.current && !isMinimized) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [thoughts, isMinimized]);

    if (!mounted) return null;

    return createPortal(
        <div className={cn(
            "fixed right-6 bottom-6 flex flex-col z-[100] bg-[#0A0A0A]/95 backdrop-blur-xl border border-[var(--border)] overflow-hidden transition-all duration-300 shadow-2xl shadow-emerald-500/10",
            isMinimized ? "w-80 h-14 rounded-full" : "w-[500px] h-[450px] rounded-2xl"
        )}>
            {/* Header */}
            <div
                className="flex items-center justify-between px-4 py-3 bg-[var(--surface-elevated)] border-b border-[var(--border)] cursor-pointer hover:bg-[var(--muted)] transition-colors shrink-0"
                onClick={() => setIsMinimized(!isMinimized)}
            >
                <div className="flex items-center gap-3 overflow-hidden">
                    <div className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                    </div>
                    <div className="flex flex-col min-w-0">
                        <span className="text-xs font-semibold text-slate-200 truncate flex items-center gap-2">
                            <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                            {nodeStatus}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate max-w-[250px]">{taskTitle}</span>
                    </div>
                </div>
                <button className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-white/10 transition-colors">
                    {isMinimized ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
            </div>

            {/* Terminal Body */}
            {!isMinimized && (
                <div
                    ref={scrollRef}
                    className="flex-1 p-4 overflow-y-auto font-mono text-xs text-slate-300 custom-scrollbar"
                >
                    {thoughts ? (
                        <div className="prose prose-sm prose-invert max-w-none prose-p:my-1 prose-pre:my-2 prose-pre:bg-black/50 prose-pre:border prose-pre:border-white/10 break-words">
                            <ReactMarkdown>{thoughts}</ReactMarkdown>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-2 opacity-50">
                            <Terminal className="w-8 h-8" />
                            <p>Waiting for agent thoughts...</p>
                        </div>
                    )}
                </div>
            )}
        </div>,
        document.body
    );
}
