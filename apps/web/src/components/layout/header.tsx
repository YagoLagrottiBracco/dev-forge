'use client';

import { NotificationBell } from './notification-bell';

export function Header() {
    return (
        <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-end border-b border-[var(--border)] bg-[var(--card)]/80 px-6 backdrop-blur">
            <NotificationBell />
        </header>
    );
}
