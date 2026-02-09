'use client';

import { useDraggable } from '@dnd-kit/core';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { GripVertical, AlertTriangle, ArrowUp, Minus, ArrowDown } from 'lucide-react';

const priorityConfig = {
    CRITICAL: { icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10' },
    HIGH: { icon: ArrowUp, color: 'text-orange-400', bg: 'bg-orange-500/10' },
    MEDIUM: { icon: Minus, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    LOW: { icon: ArrowDown, color: 'text-gray-400', bg: 'bg-gray-500/10' },
};

interface KanbanCardProps {
    task: any;
    isDragging?: boolean;
}

export function KanbanCard({ task, isDragging }: KanbanCardProps) {
    const { attributes, listeners, setNodeRef, transform } = useDraggable({
        id: task.id,
    });

    const style = transform
        ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
        : undefined;

    const priority = priorityConfig[task.priority as keyof typeof priorityConfig] || priorityConfig.MEDIUM;
    const PriorityIcon = priority.icon;

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={cn(
                'kanban-card glass rounded-lg p-3',
                isDragging && 'dragging',
            )}
        >
            <div className="flex items-start gap-2">
                <button
                    {...listeners}
                    {...attributes}
                    className="mt-0.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-grab active:cursor-grabbing"
                >
                    <GripVertical className="w-4 h-4" />
                </button>

                <div className="flex-1 min-w-0">
                    <Link
                        href={`/tasks/${task.id}`}
                        className="text-sm font-medium hover:text-[var(--accent)] transition-colors block truncate"
                    >
                        {task.title}
                    </Link>

                    {task.description && (
                        <p className="text-xs text-[var(--muted-foreground)] mt-1 line-clamp-2">
                            {task.description}
                        </p>
                    )}

                    <div className="flex items-center gap-2 mt-2">
                        <span className={cn('flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded', priority.bg, priority.color)}>
                            <PriorityIcon className="w-3 h-3" /> {task.priority}
                        </span>

                        {task.assignedBranch && (
                            <span className="text-[10px] text-[var(--muted-foreground)] font-mono truncate max-w-[120px]">
                                {task.assignedBranch}
                            </span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
