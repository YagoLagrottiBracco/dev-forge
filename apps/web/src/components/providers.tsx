'use client';

import { AuthProvider } from '@/context/auth-context';
import { NotificationProvider } from '@/context/notification-context';
import { Toaster } from 'sonner';

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <AuthProvider>
            <NotificationProvider>
                {children}
                <Toaster
                    position="top-right"
                    theme="dark"
                    toastOptions={{
                        classNames: {
                            toast: 'notif-base',
                            success: 'notif-success',
                            error: 'notif-error',
                            info: 'notif-info',
                            warning: 'notif-warning',
                        },
                    }}
                />
            </NotificationProvider>
        </AuthProvider>
    );
}
