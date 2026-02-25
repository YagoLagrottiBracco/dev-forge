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

const typeDots: Record<string, string> = {
    success: 'bg-green-500',
    error: 'bg-red-500',
    info: 'bg-blue-500',
    warning: 'bg-amber-500',
};

export function NotificationBell() {
    const { notifications, unreadCount, markAsRead, markAllAsRead, clearAll, removeNotification } = useNotifications();
    const [isOpen, setIsOpen] = useState(false);

    return (
        <DropdownMenu.Root open={isOpen} onOpenChange={setIsOpen}>
            <DropdownMenu.Trigger asChild>
                <button className={cn(
                    "relative p-2.5 rounded-xl text-[var(--muted-foreground)] hover:text-[var(--foreground)] outline-none transition-all duration-200",
                    unreadCount > 0
                        ? "hover:bg-[var(--accent)]/10 hover:shadow-[0_0_15px_rgba(139,92,246,0.1)]"
                        : "hover:bg-[var(--muted)]/60"
                )}>
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse shadow-lg shadow-red-500/30" />
                    )}
                </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    className="z-50 w-[400px] bg-[var(--card)]/95 backdrop-blur-xl border border-[var(--border)] rounded-2xl shadow-2xl shadow-black/30 animate-scale-in"
                    sideOffset={8}
                    align="end"
                >
                    <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
                        <div className="flex items-center gap-2.5">
                            <h3 className="font-semibold text-sm">Notifications</h3>
                            {unreadCount > 0 && (
                                <span className="bg-[var(--primary)] text-white text-[10px] px-2.5 py-0.5 rounded-full font-medium shadow-sm shadow-purple-500/20">
                                    {unreadCount} new
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => markAllAsRead()}
                                className="p-1.5 rounded-lg hover:bg-[var(--muted)]/60 hover:text-[var(--primary)] transition-all duration-200"
                                title="Mark all as read"
                            >
                                <Check className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => clearAll()}
                                className="p-1.5 rounded-lg hover:bg-red-500/10 hover:text-[var(--destructive)] transition-all duration-200"
                                title="Clear all"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    <div className="max-h-[420px] overflow-y-auto">
                        {notifications.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center text-[var(--muted-foreground)]">
                                <Bell className="w-8 h-8 opacity-15 mb-3" />
                                <p className="text-sm">No notifications</p>
                            </div>
                        ) : (
                            <div className="p-2 space-y-1">
                                {notifications.map((n) => (
                                    <div
                                        key={n.id}
                                        className={cn(
                                            'relative group p-3.5 rounded-xl hover:brightness-110 transition-all duration-200',
                                            typeColors[n.type] || 'bg-[var(--muted)]/30'
                                        )}
                                    >
                                        <div className="flex justify-between items-start gap-2">
                                            <div className="flex gap-3 flex-1">
                                                {/* Type dot */}
                                                <div className={cn(
                                                    'w-2 h-2 rounded-full mt-1.5 flex-shrink-0',
                                                    typeDots[n.type] || 'bg-gray-500'
                                                )} />
                                                <div className="space-y-1 min-w-0">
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
                                                            View details →
                                                        </Link>
                                                    )}
                                                    <p className="text-[10px] text-[var(--muted-foreground)]/60 pt-0.5">
                                                        {new Date(n.timestamp).toLocaleTimeString()}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    removeNotification(n.id);
                                                }}
                                                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-red-500/10 hover:text-[var(--destructive)] transition-all duration-200"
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
