'use client';

import { usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';
import { Header } from './header';
import { ApiKeyBanner } from '@/components/api-key-banner';

export function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isPublicPage = pathname.startsWith('/auth') || pathname === '/login' || pathname === '/register';

    if (isPublicPage) {
        return <>{children}</>;
    }

    return (
        <div className="flex flex-col h-screen overflow-hidden">
            <ApiKeyBanner />
            <div className="flex flex-1 overflow-hidden relative">
                <Sidebar />
                <main className="flex-1 flex flex-col overflow-hidden">
                    <Header />
                    <div className="flex-1 overflow-y-auto p-8">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
