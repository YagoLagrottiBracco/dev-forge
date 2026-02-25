'use client';

import { NotificationBell } from './notification-bell';

export function Header() {
    return (
        <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-end border-b border-[var(--border)] bg-[var(--card)]/60 px-6 backdrop-blur-xl">
            {/* Gradient bottom border accent */}
            <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/20 to-transparent" />
            <NotificationBell />
        </header>
    );
}
