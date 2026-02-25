'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from './auth-context';

interface SettingsContextType {
    settings: any | null;
    isLoadingSettings: boolean;
    refreshSettings: () => Promise<void>;
    hasRequiredKeys: boolean;
    hasValidKeys: boolean;
    keysStatus: { openai: 'valid' | 'invalid' | 'untested', anthropic: 'valid' | 'invalid' | 'untested' };
    validateKeys: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType>({
    settings: null,
    isLoadingSettings: true,
    refreshSettings: async () => { },
    hasRequiredKeys: false,
    hasValidKeys: false,
    keysStatus: { openai: 'untested', anthropic: 'untested' },
    validateKeys: async () => { },
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
    const { user, isLoading: authLoading } = useAuth();
    const [settings, setSettings] = useState<any | null>(null);
    const [isLoadingSettings, setIsLoadingSettings] = useState(true);
    const [keysStatus, setKeysStatus] = useState<{ openai: 'valid' | 'invalid' | 'untested', anthropic: 'valid' | 'invalid' | 'untested' }>({ openai: 'untested', anthropic: 'untested' });

    const validateKeys = async () => {
        try {
            const status = await api.payment.validateKeys();
            setKeysStatus(status);
        } catch (error) {
            console.error('Failed to validate keys', error);
        }
    };

    const refreshSettings = async () => {
        if (!user) return;
        try {
            setIsLoadingSettings(true);
            const data = await api.payment.getSettings();
            setSettings(data);
            if (data?.openaiApiKey || data?.anthropicApiKey) {
                validateKeys();
            }
        } catch (error) {
            console.error('Failed to load settings', error);
        } finally {
            setIsLoadingSettings(false);
        }
    };

    useEffect(() => {
        if (!authLoading) {
            if (user) {
                refreshSettings();
            } else {
                setSettings(null);
                setIsLoadingSettings(false);
            }
        }
    }, [user, authLoading]);

    const hasRequiredKeys = !!(settings?.openaiApiKey && settings?.anthropicApiKey);
    const hasValidKeys = hasRequiredKeys && keysStatus.anthropic !== 'invalid' && keysStatus.openai !== 'invalid';

    return (
        <SettingsContext.Provider value={{ settings, isLoadingSettings, refreshSettings, hasRequiredKeys, hasValidKeys, keysStatus, validateKeys }}>
            {children}
        </SettingsContext.Provider>
    );
}

export const useSettings = () => useContext(SettingsContext);
