'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Loader2, Check, X, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface CodeReviewModalProps {
    taskId: string;
    onClose: () => void;
    onSuccess: () => void;
}

export function CodeReviewModal({ taskId, onClose, onSuccess }: CodeReviewModalProps) {
    const [diff, setDiff] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState('');

    useEffect(() => {
        const fetchDiff = async () => {
            try {
                // Fetch runs to get the one waiting for code review
                const runs = await api.tasks.getRuns(taskId);
                const activeRun = runs.length > 0 ? runs[0] : null;

                if (activeRun && activeRun.status === 'WAITING_CODE_REVIEW' && activeRun.reviewDiff) {
                    setDiff(activeRun.reviewDiff);
                } else {
                    toast.error('No pending code review found.');
                    onClose();
                }
            } catch (err) {
                toast.error('Failed to load code review details.');
                onClose();
            } finally {
                setLoading(false);
            }
        };

        fetchDiff();
    }, [taskId, onClose]);

    const handleAction = async (approved: boolean) => {
        if (!approved && !feedback.trim()) {
            toast.error('Please provide feedback for the rejection.');
            return;
        }

        setSubmitting(true);
        try {
            await api.tasks.submitCodeReview(taskId, approved, approved ? '' : feedback);
            toast.success(approved ? 'Code Review Approved!' : 'Code Review Rejected.');
            onSuccess();
            onClose();
        } catch (err) {
            toast.error('Failed to submit code review decision.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200">
            <div
                className="glass rounded-3xl p-6 w-full max-w-5xl max-h-[90vh] flex flex-col gap-6 animate-scale-in shadow-2xl shadow-black/50 border border-[var(--border)] overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between shrink-0">
                    <h2 className="text-xl font-semibold bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 text-[var(--accent)]" />
                        Human-in-the-Loop: Code Review
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-full hover:bg-[var(--muted)]/50 transition-colors text-[var(--muted-foreground)] hover:text-white"
                        disabled={submitting}
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto bg-[#1e1e1e] rounded-xl border border-[var(--border)] relative">
                    {loading ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-[#1e1e1e]/50 backdrop-blur-sm z-10">
                            <Loader2 className="w-8 h-8 animate-spin text-[var(--primary)]" />
                        </div>
                    ) : (
                        <pre className="p-4 text-xs font-mono text-zinc-300 whitespace-pre-wrap">
                            {diff || 'No changes detected.'}
                        </pre>
                    )}
                </div>

                <div className="flex flex-col gap-3 shrink-0">
                    <textarea
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                        placeholder="Leave feedback if rejecting..."
                        rows={3}
                        className="w-full rounded-xl border border-input bg-[var(--surface-elevated)]/50 px-4 py-3 text-sm ring-offset-background placeholder:text-muted-foreground/60 focus-visible:outline-none focus:bg-[var(--surface-elevated)] focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-[var(--accent)]/40 transition-all resize-none"
                    />

                    <div className="flex items-center justify-end gap-3 mt-2">
                        <Button
                            variant="destructive"
                            onClick={() => handleAction(false)}
                            disabled={submitting || loading || !feedback.trim()}
                            className="bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white border border-red-500/20"
                        >
                            <X className="w-4 h-4 mr-2" />
                            Reject
                        </Button>
                        <Button
                            onClick={() => handleAction(true)}
                            disabled={submitting || loading}
                            className="bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500 hover:text-white border border-emerald-500/20"
                        >
                            <Check className="w-4 h-4 mr-2" />
                            Approve
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
