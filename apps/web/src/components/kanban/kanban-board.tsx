'use client';

import { useState } from 'react';
import {
    DndContext,
    DragOverlay,
    closestCorners,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
    type DragStartEvent,
} from '@dnd-kit/core';
import { KanbanColumn } from './kanban-column';
import { KanbanCard, KanbanCardOverlay } from './kanban-card';
import { useSettings } from '@/context/settings-context';
import { useNotifications } from '@/context/notification-context';

const COLUMNS = [
    { id: 'TODO', label: 'To Do', color: 'var(--status-todo)' },
    { id: 'ARCHITECTING', label: 'Architecting', color: 'var(--status-architecting)' },
    { id: 'APPROVAL', label: 'Approval', color: 'var(--status-approval)' },
    { id: 'CODING', label: 'Coding', color: 'var(--status-coding)' },
    { id: 'CODE_REVIEW', label: 'Code Review', color: 'var(--status-qa)' },
    { id: 'QA', label: 'QA', color: 'var(--status-qa)' },
    { id: 'DONE', label: 'Done', color: 'var(--status-done)' },
];

interface KanbanBoardProps {
    tasks: any[];
    onStatusChange: (taskId: string, newStatus: string) => void;
    onDeleteTask: (taskId: string) => void;
    onReviewCode: (taskId: string) => void;
}

export function KanbanBoard({ tasks, onStatusChange, onDeleteTask, onReviewCode }: KanbanBoardProps) {
    const [activeTask, setActiveTask] = useState<any>(null);
    const { settings } = useSettings();
    const credits = settings?.credits || 0;
    const { addNotification } = useNotifications();

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 5 },
        }),
    );

    const handleDragStart = (event: DragStartEvent) => {
        const task = tasks.find((t) => t.id === event.active.id);
        setActiveTask(task);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        setActiveTask(null);
        const { active, over } = event;
        if (!over) return;

        const taskId = active.id as string;
        const newStatus = over.id as string;
        const task = tasks.find((t) => t.id === taskId);

        if (newStatus === 'ARCHITECTING' && credits <= 0) {
            addNotification('warning', 'Sem Créditos', 'Você não possui créditos suficientes para iniciar uma IA.');
            return;
        }

        if (task && task.status !== newStatus && COLUMNS.some((c) => c.id === newStatus)) {
            onStatusChange(taskId, newStatus);
        }
    };

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
        >
            <div className="flex gap-4 overflow-x-auto pb-4">
                {COLUMNS.map((column) => (
                    <KanbanColumn
                        key={column.id}
                        id={column.id}
                        label={column.label}
                        color={column.color}
                        tasks={tasks.filter((t) => {
                            if (column.id === 'QA' && t.status === 'QA_GEN') return true;
                            return t.status === column.id;
                        })}
                        onDeleteTask={onDeleteTask}
                        onReviewCode={onReviewCode}
                        onRunAll={
                            column.id === 'TODO'
                                ? () => tasks.filter(t => t.status === 'TODO').forEach(t => onStatusChange(t.id, 'ARCHITECTING'))
                                : column.id === 'APPROVAL'
                                    ? () => tasks.filter(t => t.status === 'APPROVAL').forEach(t => onStatusChange(t.id, 'CODING'))
                                    : undefined
                        }
                    />
                ))}
            </div>

            <DragOverlay>
                {activeTask ? <KanbanCardOverlay task={activeTask} /> : null}
            </DragOverlay>
        </DndContext>
    );
}
