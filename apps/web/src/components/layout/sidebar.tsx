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
import { useSettings } from '@/context/settings-context';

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
    const { settings } = useSettings();

    return (
        <aside
            className={cn(
                'flex flex-col border-r border-[var(--border)] bg-[var(--card)]/80 backdrop-blur-xl transition-all duration-300 relative',
                collapsed ? 'w-[72px]' : 'w-[260px]',
            )}
        >
            {/* Subtle gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-b from-purple-500/[0.02] to-transparent pointer-events-none" />

            {/* Collapse toggle (Premium Floating Edge Handle) */}
            <button
                onClick={() => setCollapsed(!collapsed)}
                className="absolute -right-4 top-7 z-50 flex items-center justify-center w-8 h-8 bg-[var(--surface-elevated)] border border-[var(--border)] rounded-full text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)]/50 shadow-md hover:shadow-lg transition-all duration-300"
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
                {collapsed ? <ChevronRight className="w-4 h-4 ml-0.5" /> : <ChevronLeft className="w-4 h-4 mr-0.5" />}
            </button>

            {/* Logo */}
            <div className="relative flex items-center gap-3 px-4 py-5 border-b border-[var(--border)]">
                <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-[var(--gradient-end)] animate-pulse-glow shadow-lg shadow-purple-500/20">
                    <Zap className="w-5 h-5 text-white" />
                </div>
                {!collapsed && (
                    <div className="animate-fade-in">
                        <h1 className="text-lg font-bold tracking-tight gradient-text">
                            DEV-FORGE
                        </h1>
                        <p className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-[0.2em]">
                            AI Factory
                        </p>
                    </div>
                )}
            </div>

            {/* Navigation */}
            <nav className="relative flex-1 px-3 py-4 space-y-1">
                {navItems.map((item) => {
                    const isActive =
                        pathname === item.href ||
                        (item.href !== '/' && pathname.startsWith(item.href));

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group relative',
                                isActive
                                    ? 'bg-purple-500/10 text-purple-400 shadow-sm'
                                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]/60',
                            )}
                        >
                            {/* Active indicator bar */}
                            {isActive && (
                                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-gradient-to-b from-[var(--primary)] to-[var(--gradient-end)]" />
                            )}
                            <item.icon
                                className={cn(
                                    'w-5 h-5 flex-shrink-0 transition-colors',
                                    isActive ? 'text-purple-400' : 'group-hover:text-[var(--foreground)]',
                                )}
                            />
                            {!collapsed && <span>{item.label}</span>}
                        </Link>
                    );
                })}
            </nav>

            {/* Bottom Section */}
            <div className="flex flex-col border-t border-[var(--border)] mt-auto bg-[var(--card)]/50 backdrop-blur-md pb-2">
                {/* Credits Display */}
                <div className="px-4 py-4 border-b border-[var(--border)]/50">
                    <div className="bg-gradient-to-br from-purple-500/10 to-[var(--primary)]/5 border border-purple-500/20 rounded-xl p-3 flex flex-col gap-1 items-start justify-center relative overflow-hidden group shadow-sm">
                        <div className="absolute top-0 right-0 w-16 h-16 bg-purple-500/10 blur-xl rounded-full group-hover:bg-[var(--accent)]/20 transition-colors" />
                        <span className="text-[10px] text-purple-400 font-semibold uppercase tracking-wider flex items-center gap-1.5 z-10">
                            <Zap className="w-3 h-3" /> AI Credits
                        </span>
                        {!collapsed && (
                            <div className="flex items-baseline gap-1.5 mt-0.5 z-10">
                                <span className="text-xl font-bold bg-gradient-to-r from-[var(--foreground)] to-[var(--foreground)]/70 bg-clip-text text-transparent">
                                    {settings?.credits ?? '0'}
                                </span>
                                <span className="text-[10px] font-medium text-[var(--muted-foreground)] uppercase">/ run</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div className="p-3">
                    <button
                        onClick={logout}
                        className={cn(
                            "flex items-center gap-3 p-2.5 rounded-xl text-sm font-medium transition-all duration-200 text-red-400 hover:bg-red-500/15 hover:text-red-400 group",
                            collapsed ? "justify-center w-full" : "px-3 w-full"
                        )}
                        title="Logout"
                    >
                        <LogOut className="w-[18px] h-[18px] flex-shrink-0 group-hover:-translate-x-0.5 transition-transform" />
                        {!collapsed && <span>Logout</span>}
                    </button>
                </div>
            </div>
        </aside>
    );
}
