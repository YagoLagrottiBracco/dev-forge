'use client';

import { Bell, Check, Trash2 } from 'lucide-react';
import { useNotifications } from '@/context/notification-context';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useState } from 'react';

const typeColors: Record<string, string> = {
    success: 'notif-base notif-success',
    error: 'notif-base notif-error',
    info: 'notif-base notif-info',
    warning: 'notif-base notif-warning',
};

export function NotificationBell() {
    const { notifications, unreadCount, markAsRead, markAllAsRead, clearAll, removeNotification } = useNotifications();
    const [isOpen, setIsOpen] = useState(false);

    return (
        <DropdownMenu.Root open={isOpen} onOpenChange={setIsOpen}>
            <DropdownMenu.Trigger asChild>
                <button className="relative p-2 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] outline-none">
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    )}
                </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    className="z-50 w-[380px] bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl animate-in fade-in zoom-in-95"
                    sideOffset={5}
                    align="end"
                >
                    <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
                        <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-sm">Notifications</h3>
                            {unreadCount > 0 && (
                                <span className="bg-[var(--primary)] text-white text-[10px] px-2 py-0.5 rounded-full font-medium">
                                    {unreadCount} new
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => markAllAsRead()}
                                className="p-1 hover:text-[var(--primary)]"
                                title="Mark all as read"
                            >
                                <Check className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => clearAll()}
                                className="p-1 hover:text-[var(--destructive)]"
                                title="Clear all"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    <div className="max-h-[400px] overflow-y-auto">
                        {notifications.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-8 text-center text-[var(--muted-foreground)]">
                                <Bell className="w-8 h-8 opacity-20 mb-2" />
                                <p className="text-sm">No notifications</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-[var(--border)]">
                                {notifications.map((n) => (
                                    <div
                                        key={n.id}
                                        className={cn(
                                            'relative group p-4 hover:brightness-110 transition-all',
                                            typeColors[n.type] || 'border-l-4 border-l-transparent bg-[var(--card)]'
                                        )}
                                    >
                                        <div className="flex justify-between items-start gap-2">
                                            <div className="flex-1 space-y-1">
                                                <p className={cn('text-sm font-medium', !n.read ? 'text-[var(--foreground)]' : 'text-[var(--muted-foreground)]')}>
                                                    {n.title}
                                                </p>
                                                {n.message && (
                                                    <p className="text-xs text-[var(--muted-foreground)] line-clamp-2">
                                                        {n.message}
                                                    </p>
                                                )}
                                                {n.link && (
                                                    <Link
                                                        href={n.link}
                                                        onClick={() => {
                                                            markAsRead(n.id);
                                                            setIsOpen(false);
                                                        }}
                                                        className="block text-xs text-[var(--accent)] hover:underline mt-1"
                                                    >
                                                        View details
                                                    </Link>
                                                )}
                                                <p className="text-[10px] text-[var(--muted-foreground)] pt-1">
                                                    {new Date(n.timestamp).toLocaleTimeString()}
                                                </p>
                                            </div>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    removeNotification(n.id);
                                                }}
                                                className="opacity-0 group-hover:opacity-100 p-1 hover:text-[var(--destructive)] transition-opacity"
                                            >
                                                <Trash2 className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
