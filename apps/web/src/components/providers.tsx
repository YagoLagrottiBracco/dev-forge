'use client';

import { AuthProvider } from '@/context/auth-context';
import { SettingsProvider } from '@/context/settings-context';
import { NotificationProvider } from '@/context/notification-context';
import { ProgressProvider } from '@bprogress/next/app';
import { Toaster } from 'sonner';

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <AuthProvider>
            <SettingsProvider>
                <NotificationProvider>
                    <ProgressProvider height="4px" color="var(--primary)" options={{ showSpinner: false }} shallowRouting />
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
            </SettingsProvider>
        </AuthProvider>
    );
}
