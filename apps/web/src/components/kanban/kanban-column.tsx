'use client';

import { useDroppable } from '@dnd-kit/core';
import { KanbanCard } from './kanban-card';
import { cn } from '@/lib/utils';
import { Play } from 'lucide-react';

interface KanbanColumnProps {
    id: string;
    label: string;
    color: string;
    tasks: any[];
    onDeleteTask?: (taskId: string) => void;
    onRunAll?: () => void;
    onReviewCode?: (taskId: string) => void;
}

export function KanbanColumn({ id, label, color, tasks, onDeleteTask, onRunAll, onReviewCode }: KanbanColumnProps) {
    const { isOver, setNodeRef } = useDroppable({ id });

    return (
        <div
            ref={setNodeRef}
            className={cn(
                'kanban-column flex-shrink-0 w-[280px] rounded-2xl p-3.5 border border-[var(--border)] bg-[var(--card)]/50 transition-all duration-200',
                isOver && 'drag-over border-[var(--accent)]/30 shadow-md shadow-purple-500/5',
            )}
        >
            {/* Column Header */}
            <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                    <h3 className="text-sm font-semibold">{label}</h3>
                </div>
                <div className="flex items-center gap-2">
                    {onRunAll && tasks.length > 0 && (
                        <button
                            onClick={onRunAll}
                            className="p-1 text-[var(--muted-foreground)] hover:text-emerald-400 hover:bg-emerald-400/10 rounded-md transition-colors"
                            title="Run all tasks in this column"
                        >
                            <Play className="w-4 h-4" />
                        </button>
                    )}
                    <span className="text-xs text-[var(--muted-foreground)] bg-[var(--muted)] px-2 py-0.5 rounded-full">
                        {tasks.length}
                    </span>
                </div>
            </div>

            {/* Cards */}
            <div className="flex flex-col gap-3">
                {tasks.map((task) => (
                    <KanbanCard
                        key={task.id}
                        task={task}
                        onDelete={onDeleteTask ? () => onDeleteTask(task.id) : undefined}
                        onReviewCode={onReviewCode ? () => onReviewCode(task.id) : undefined}
                    />
                ))}
                {tasks.length === 0 && (
                    <div className="text-center py-8 text-xs text-[var(--muted-foreground)]">
                        Drop tasks here
                    </div>
                )}
            </div>
        </div>
    );
}
