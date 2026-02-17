'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    LayoutDashboard,
    FolderKanban,
    Bot,
    Settings,
    Zap,
    ChevronLeft,
    ChevronRight,
    User,
    LogOut
} from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';

const navItems = [
    { href: '/', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/projects', label: 'Projects', icon: FolderKanban },
    { href: '/agents', label: 'Agent Runs', icon: Bot },
    { href: '/settings/profile', label: 'Profile', icon: User },
];

export function Sidebar() {
    const pathname = usePathname();
    const [collapsed, setCollapsed] = useState(false);
    const { logout } = useAuth();

    return (
        <aside
            className={cn(
                'flex flex-col border-r border-[var(--border)] bg-[var(--card)] transition-all duration-300',
                collapsed ? 'w-[68px]' : 'w-[260px]',
            )}
        >
            {/* Logo */}
            <div className="flex items-center gap-3 px-4 py-5 border-b border-[var(--border)]">
                <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--primary)] to-[var(--gradient-end)] animate-pulse-glow">
                    <Zap className="w-5 h-5 text-white" />
                </div>
                {!collapsed && (
                    <div className="animate-fade-in">
                        <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                            DEV-FORGE
                        </h1>
                        <p className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-widest">
                            AI Factory
                        </p>
                    </div>
                )}
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-3 py-4 space-y-1">
                {navItems.map((item) => {
                    const isActive =
                        pathname === item.href ||
                        (item.href !== '/' && pathname.startsWith(item.href));

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                                isActive
                                    ? 'bg-[var(--primary)]/15 text-[var(--accent)] shadow-sm border border-[var(--accent)]/20'
                                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]',
                            )}
                        >
                            <item.icon
                                className={cn(
                                    'w-5 h-5 flex-shrink-0',
                                    isActive && 'text-[var(--accent)]',
                                )}
                            />
                            {!collapsed && <span>{item.label}</span>}
                        </Link>
                    );
                })}
            </nav>

            {/* Collapse toggle */}
            <div className="p-3 border-t border-[var(--border)]">
                <div className="flex flex-col gap-2">
                    <button
                        onClick={() => setCollapsed(!collapsed)}
                        className="flex items-center justify-center w-full p-2 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
                    >
                        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>

                    <button
                        onClick={logout}
                        className={cn(
                            "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 text-red-500 hover:bg-red-500/10 hover:text-red-600",
                            collapsed && "justify-center px-2"
                        )}
                    >
                        <LogOut className="w-5 h-5 flex-shrink-0" />
                        {!collapsed && <span>Logout</span>}
                    </button>
                </div>
            </div>
        </aside>
    );
}
