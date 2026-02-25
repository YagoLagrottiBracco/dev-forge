'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { api } from '@/lib/api';

interface User {
    id: string;
    email: string;
    name: string;
    role: string;
}

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    login: (token: string, user: User) => void;
    logout: () => void;
    updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    isLoading: true,
    login: () => { },
    logout: () => { },
    updateUser: () => { },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        const initAuth = async () => {
            const token = localStorage.getItem('token');
            if (!token) {
                setIsLoading(false);
                if (!pathname.startsWith('/auth') && pathname !== '/login' && pathname !== '/register') {
                    router.push('/login');
                }
                return;
            }

            try {
                const profile = await api.auth.getProfile();
                setUser(profile);
            } catch (error) {
                console.error('Auth check failed', error);
                localStorage.removeItem('token');
                if (!pathname.startsWith('/auth') && pathname !== '/login' && pathname !== '/register') {
                    router.push('/login');
                }
            } finally {
                setIsLoading(false);
            }
        };

        initAuth();
    }, [pathname]); // Re-run on path change? No, initAuth should be once, but protection check should be on path change.

    // Separate effect for route protection
    useEffect(() => {
        if (!isLoading && !user) {
            const isPublicParams = pathname.startsWith('/auth') || pathname === '/login' || pathname === '/register';
            if (!isPublicParams) {
                router.push('/login');
            }
        }
    }, [user, isLoading, pathname]);

    const login = (token: string, user: User) => {
        localStorage.setItem('token', token);
        setUser(user);
        router.push('/');
    };

    const logout = () => {
        localStorage.removeItem('token');
        setUser(null);
        router.push('/login');
    };

    const updateUser = (newUser: User) => {
        setUser(newUser);
    };

    return (
        <AuthContext.Provider value={{ user, isLoading, login, logout, updateUser }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
