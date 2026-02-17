'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';

export interface Notification {
    id: string;
    title: string;
    message?: string;
    type: 'info' | 'success' | 'warning' | 'error';
    link?: string;
    timestamp: number;
    read: boolean;
}

interface NotificationContextType {
    notifications: Notification[];
    unreadCount: number;
    addNotification: (type: Notification['type'], title: string, message?: string, link?: string) => void;
    markAsRead: (id: string) => void;
    markAllAsRead: () => void;
    clearAll: () => void;
    removeNotification: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        const stored = localStorage.getItem('notifications');
        if (stored) {
            try {
                setNotifications(JSON.parse(stored));
            } catch (e) {
                console.error(e);
            }
        }
    }, []);

    useEffect(() => {
        if (mounted) {
            localStorage.setItem('notifications', JSON.stringify(notifications));
        }
    }, [notifications, mounted]);

    const addNotification = (type: Notification['type'], title: string, message?: string, link?: string) => {
        const newNotification: Notification = {
            id: crypto.randomUUID(),
            title,
            message,
            type,
            link,
            timestamp: Date.now(),
            read: false,
        };

        setNotifications((prev) => [newNotification, ...prev]);

        if (type === 'success') toast.success(title, { description: message });
        else if (type === 'error') toast.error(title, { description: message });
        else if (type === 'info') toast.info(title, { description: message });
        else if (type === 'warning') toast.warning(title, { description: message });
    };

    const markAsRead = (id: string) => {
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    };

    const markAllAsRead = () => {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    };

    const clearAll = () => {
        setNotifications([]);
    };

    const removeNotification = (id: string) => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
    };

    return (
        <NotificationContext.Provider
            value={{
                notifications,
                unreadCount: notifications.filter((n) => !n.read).length,
                addNotification,
                markAsRead,
                markAllAsRead,
                clearAll,
                removeNotification,
            }}
        >
            {children}
        </NotificationContext.Provider>
    );
}

export function useNotifications() {
    const context = useContext(NotificationContext);
    if (!context) throw new Error('useNotifications error');
    return context;
}
