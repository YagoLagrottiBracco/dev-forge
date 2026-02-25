'use client';

import { useSettings } from '@/context/settings-context';
import { AlertCircle, ArrowRight, HelpCircle } from 'lucide-react';
import Link from 'next/link';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";

export function ApiKeyBanner() {
    const { settings, hasRequiredKeys, hasValidKeys, keysStatus, isLoadingSettings } = useSettings();
    const credits = settings?.credits || 0;

    if (isLoadingSettings) {
        return null;
    }

    // Only show warnings if credits are 10 or below
    if (credits > 10) {
        return null;
    }

    if (!hasRequiredKeys) {
        return (
            <div className="bg-orange-600/10 border-b border-orange-600/20 text-orange-200 px-4 py-2.5 flex items-center justify-center gap-3 text-sm flex-wrap shrink-0">
                <AlertCircle className="w-4 h-4 text-orange-500 shrink-0" />
                <span className="font-medium inline-flex items-center gap-1.5">
                    Você precisa configurar suas chaves de API da Anthropic e da OpenAI para criar projetos e rodar IAs ou então usar as nossas, será consumido mais créditos.
                    <TooltipProvider delayDuration={100}>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button className="inline-flex items-center justify-center rounded-full hover:bg-black/10 p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">
                                    <HelpCircle className="w-4 h-4 text-orange-500" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom" className="max-w-xs text-sm bg-neutral-900 border-neutral-800 text-neutral-200 p-3 leading-relaxed">
                                <p className="mb-2"><strong>Regras de consumo de créditos:</strong></p>
                                <ul className="list-disc pl-4 space-y-1 text-neutral-300">
                                    <li><strong>3 créditos:</strong> Usando chaves nativas do sistema (nenhuma chave sua configurada).</li>
                                    <li><strong>2 créditos:</strong> Usando apenas uma chave sua (Anthropic ou OpenAI).</li>
                                    <li><strong>1 crédito:</strong> Usando suas próprias chaves (Ambas configuradas e com saldo).</li>
                                </ul>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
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
                <span className="font-medium inline-flex items-center gap-1.5">
                    Suas chaves de API estão inválidas ou sem saldo de créditos (Verifique OpenAI e Anthropic). Será consumido mais créditos.
                    <TooltipProvider delayDuration={100}>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button className="inline-flex items-center justify-center rounded-full hover:bg-black/10 p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
                                    <HelpCircle className="w-4 h-4 text-red-500" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom" className="max-w-xs text-sm bg-neutral-900 border-neutral-800 text-neutral-200 p-3 leading-relaxed">
                                <p className="mb-2"><strong>Regras de consumo de créditos:</strong></p>
                                <ul className="list-disc pl-4 space-y-1 text-neutral-300">
                                    <li><strong>3 créditos:</strong> Usando chaves nativas do sistema (nenhuma chave sua configurada).</li>
                                    <li><strong>2 créditos:</strong> Usando apenas uma chave sua (Anthropic ou OpenAI).</li>
                                    <li><strong>1 crédito:</strong> Usando suas próprias chaves (Ambas configuradas e com saldo).</li>
                                </ul>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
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
