'use client';

import { useDraggable } from '@dnd-kit/core';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { GripVertical, AlertTriangle, ArrowUp, Minus, ArrowDown, Trash2 } from 'lucide-react';

const priorityConfig = {
    CRITICAL: { icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10' },
    HIGH: { icon: ArrowUp, color: 'text-orange-400', bg: 'bg-orange-500/10' },
    MEDIUM: { icon: Minus, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    LOW: { icon: ArrowDown, color: 'text-gray-400', bg: 'bg-gray-500/10' },
};

interface KanbanCardProps {
    task: any;
    onDelete?: () => void;
}

// ─── Content Component (Pure UI) ─────────────────────────────
interface KanbanCardContentProps {
    task: any;
    dragListeners?: any;
    isOverlay?: boolean;
    innerRef?: (node: HTMLElement | null) => void;
    style?: React.CSSProperties;
    attributes?: any;
    className?: string;
    onDelete?: () => void;
    onReviewCode?: () => void;
}

function KanbanCardContent({
    task,
    dragListeners,
    isOverlay,
    innerRef,
    style,
    attributes,
    className,
    onDelete,
    onReviewCode,
}: KanbanCardContentProps) {
    const priority = priorityConfig[task.priority as keyof typeof priorityConfig] || priorityConfig.MEDIUM;
    const PriorityIcon = priority.icon;

    return (
        <div
            ref={innerRef}
            style={style}
            {...attributes}
            className={cn(
                'kanban-card glass rounded-xl p-3.5 select-none group relative bg-[var(--card)] transition-all duration-200 hover:shadow-sm',
                isOverlay && 'shadow-2xl ring-2 ring-[var(--accent)] rotate-2 cursor-grabbing z-50',
                className
            )}
        >
            <div className="flex items-start gap-2">
                {/* Drag Handle */}
                <div
                    {...dragListeners}
                    className="mt-0.5 text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-grab active:cursor-grabbing touch-none p-1 -m-1"
                    title="Drag to move"
                >
                    <GripVertical className="w-4 h-4" />
                </div>

                <div className="flex-1 min-w-0">
                    <Link
                        href={`/tasks/${task.id}`}
                        className="text-sm font-medium hover:text-[var(--accent)] transition-colors block truncate"
                        draggable={false} // Prevent native drag
                    >
                        {task.title}
                    </Link>

                    {task.description && (
                        <p className="text-xs text-[var(--muted-foreground)] mt-1 line-clamp-2">
                            {task.description}
                        </p>
                    )}

                    {!isOverlay && onDelete && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                onDelete();
                            }}
                            className="absolute top-3 right-3 p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--destructive)] hover:bg-[var(--destructive)]/10 opacity-0 group-hover:opacity-100 transition-all duration-200"
                            title="Delete task"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    )}

                    <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className={cn('flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full flex-shrink-0', priority.bg, priority.color)}>
                            <PriorityIcon className="w-3 h-3" /> {task.priority}
                        </span>

                        {task.estimatedCost > 0 && (
                            <span
                                className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono border border-emerald-500/20 flex-shrink-0"
                                title="Estimated AI Cost"
                            >
                                ~${task.estimatedCost.toFixed(4)}
                            </span>
                        )}

                        {task.assignedBranch && (
                            <span className="text-[10px] text-[var(--muted-foreground)] font-mono truncate max-w-[120px]">
                                {task.assignedBranch}
                            </span>
                        )}
                    </div>
                    {task.status === 'CODE_REVIEW' && !isOverlay && (
                        <div className="mt-3">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    onReviewCode?.();
                                }}
                                className="w-full relative group/btn flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg overflow-hidden transition-all duration-300 transform hover:scale-[1.02] active:scale-95 bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/20"
                            >
                                <span className="absolute inset-0 w-full h-full -mt-1 rounded-lg opacity-30 bg-gradient-to-b from-transparent via-transparent to-black" />
                                <span className="relative flex items-center gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    Review Code
                                </span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// ─── Draggable Item (For the list) ───────────────────────────
export function KanbanCard({ task, onDelete, onReviewCode }: KanbanCardProps & { onReviewCode?: () => void }) {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
        id: task.id,
    });

    const style = transform ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    } : undefined;

    if (isDragging) {
        return (
            <KanbanCardContent
                task={task}
                innerRef={setNodeRef}
                style={style}
                className="opacity-0 pointer-events-none"
            />
        );
    }

    return (
        <KanbanCardContent
            task={task}
            innerRef={setNodeRef}
            style={style}
            attributes={attributes}
            dragListeners={listeners}
            onDelete={onDelete}
            onReviewCode={onReviewCode}
        />
    );
}

// ─── Overlay Item (For the drag layer) ───────────────────────
export function KanbanCardOverlay({ task }: { task: any }) {
    if (!task) return null;
    return <KanbanCardContent task={task} isOverlay className="w-[256px]" />;
}
