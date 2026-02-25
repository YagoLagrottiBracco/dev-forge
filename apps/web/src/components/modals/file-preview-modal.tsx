'use client';

import { useEffect, useRef, useState } from 'react';
import { X, FileCode2, Copy, Check } from 'lucide-react';

interface FilePreviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    filePath: string;
    language: string;
    description: string;
    content: string | null;
    loading: boolean;
}

export function FilePreviewModal({
    isOpen,
    onClose,
    filePath,
    language,
    description,
    content,
    loading,
}: FilePreviewModalProps) {
    const [copied, setCopied] = useState(false);
    const overlayRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleEsc);
        return () => document.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleCopy = async () => {
        if (!content) return;
        await navigator.clipboard.writeText(content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const fileName = filePath.split('/').pop() || filePath;

    return (
        <div
            ref={overlayRef}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md animate-fade-in"
            onClick={(e) => {
                if (e.target === overlayRef.current) onClose();
            }}
        >
            <div className="w-full max-w-4xl max-h-[85vh] m-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xl shadow-black/30 flex flex-col overflow-hidden animate-scale-in">
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-3.5 bg-[var(--surface-elevated)] border-b border-[var(--border)] rounded-t-2xl">
                    <div className="flex items-center gap-3 min-w-0">
                        <FileCode2 className="w-4 h-4 text-[var(--accent)] flex-shrink-0" />
                        <div className="min-w-0">
                            <p className="text-sm font-mono font-medium truncate">{filePath}</p>
                            <p className="text-xs text-[var(--muted-foreground)] truncate">{description}</p>
                        </div>
                        <span className="ml-2 text-[10px] px-2.5 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] flex-shrink-0">
                            {language}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        {content && (
                            <button
                                onClick={handleCopy}
                                className="p-1.5 rounded-lg hover:bg-[var(--muted)] transition-all duration-200 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                                title="Copy content"
                            >
                                {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="p-1.5 rounded-md hover:bg-[var(--muted)] transition-colors text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-auto p-0">
                    {loading ? (
                        <div className="flex items-center justify-center h-48 text-[var(--muted-foreground)]">
                            <div className="animate-pulse">Loading file content...</div>
                        </div>
                    ) : content ? (
                        <pre className="text-sm font-mono p-5 leading-relaxed whitespace-pre-wrap break-words">
                            <code>{content}</code>
                        </pre>
                    ) : (
                        <div className="flex items-center justify-center h-48 text-[var(--muted-foreground)]">
                            <p className="text-sm">File not yet generated. Content will be available after coding phase.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
