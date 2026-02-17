'use client';

import { AuthProvider } from '@/context/auth-context';
import { NotificationProvider } from '@/context/notification-context';
import { Toaster } from 'sonner';

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <AuthProvider>
            <NotificationProvider>
                {children}
                <Toaster richColors position="top-right" />
            </NotificationProvider>
        </AuthProvider>
    );
}
