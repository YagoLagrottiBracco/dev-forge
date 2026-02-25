'use client';

import { useSettings } from '@/context/settings-context';
import { AlertCircle, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export function ApiKeyBanner() {
    const { hasRequiredKeys, hasValidKeys, keysStatus, isLoadingSettings } = useSettings();

    if (isLoadingSettings) {
        return null;
    }

    if (!hasRequiredKeys) {
        return (
            <div className="bg-orange-600/10 border-b border-orange-600/20 text-orange-200 px-4 py-2.5 flex items-center justify-center gap-3 text-sm flex-wrap shrink-0">
                <AlertCircle className="w-4 h-4 text-orange-500 shrink-0" />
                <span className="font-medium">
                    Você precisa configurar suas chaves de API da Anthropic e da OpenAI para criar projetos e rodar IAs.
                </span>
                <Link
                    href="/settings/integrations"
                    className="font-bold hover:text-orange-400 underline decoration-orange-600/50 hover:decoration-orange-400 underline-offset-4 flex items-center gap-1 transition-colors group ml-2"
                >
                    Configurar Agora <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
            </div>
        );
    }

    if (keysStatus.anthropic === 'invalid' || keysStatus.openai === 'invalid') {
        return (
            <div className="bg-red-600/10 border-b border-red-600/20 text-red-200 px-4 py-2.5 flex items-center justify-center gap-3 text-sm flex-wrap shrink-0">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                <span className="font-medium">
                    Suas chaves de API estão inválidas ou sem saldo de créditos (Verifique OpenAI e Anthropic). Agents não vão funcionar.
                </span>
                <Link
                    href="/settings/integrations"
                    className="font-bold hover:text-red-400 underline decoration-red-600/50 hover:decoration-red-400 underline-offset-4 flex items-center gap-1 transition-colors group ml-2"
                >
                    Verificar Chaves <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
            </div>
        );
    }

    return null;
}
