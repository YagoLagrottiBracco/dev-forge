'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Github, CheckCircle2, XCircle, Zap } from 'lucide-react';
import { useSettings } from '@/context/settings-context';

export default function IntegrationsPage() {
    const [isLoading, setIsLoading] = useState(false);
    const { refreshSettings, keysStatus, validateKeys } = useSettings();
    const [settings, setSettings] = useState<any>({});
    const [githubStatus, setGithubStatus] = useState<{ connected: boolean; username: string | null; scopes?: string[] }>({
        connected: false,
        username: null,
        scopes: [],
    });

    useEffect(() => {
        loadSettings();
        loadGithubStatus();
    }, []);

    const loadSettings = async () => {
        try {
            const data = await api.payment.getSettings();
            setSettings(data || {});
        } catch (error) {
            console.error('Failed to load settings', error);
        }
    };

    const loadGithubStatus = async () => {
        try {
            const status = await api.projects.getGithubStatus();
            setGithubStatus(status);
        } catch (error) {
            console.error('Failed to load GitHub status', error);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            await api.payment.updateSettings(settings);
            toast.success('Integrations updated successfully');
            loadGithubStatus();
            await refreshSettings();
        } catch (error: any) {
            toast.error(error.message || 'Update failed');
        } finally {
            setIsLoading(false);
        }
    };

    const handleChange = (key: string, value: string) => {
        setSettings((prev: any) => ({ ...prev, [key]: value }));
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <Github className="w-5 h-5" />
                                GitHub Integration
                            </CardTitle>
                            <CardDescription>
                                Connect your GitHub account to create repositories from projects.
                            </CardDescription>
                        </div>
                        {githubStatus.connected ? (
                            <div className="flex items-center gap-2 text-sm text-green-500 bg-green-500/10 px-3 py-1.5 rounded-full">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>@{githubStatus.username}</span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 text-sm text-[var(--muted-foreground)] bg-[var(--muted)] px-3 py-1.5 rounded-full">
                                <XCircle className="w-4 h-4" />
                                <span>Not connected</span>
                            </div>
                        )}
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Personal Access Token (PAT)</label>
                        <Input
                            value={settings.githubToken || ''}
                            onChange={(e) => handleChange('githubToken', e.target.value)}
                            placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                            type="password"
                        />
                        <p className="text-xs text-muted-foreground">
                            Generate a token at{' '}
                            <a
                                href="https://github.com/settings/tokens"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[var(--primary)] hover:underline"
                            >
                                github.com/settings/tokens
                            </a>{' '}
                            with <code className="text-xs bg-[var(--muted)] px-1 py-0.5 rounded">repo</code> and <code className="text-xs bg-[var(--muted)] px-1 py-0.5 rounded">delete_repo</code> scopes.
                        </p>
                        {githubStatus.connected && githubStatus.scopes && !githubStatus.scopes.includes('delete_repo') && (
                            <div className="mt-2 text-xs text-amber-500 bg-amber-500/10 p-2.5 rounded border border-amber-500/20">
                                <strong>Warning:</strong> Your token is missing the <code>delete_repo</code> scope. You won&apos;t be able to delete GitHub repositories directly from the DevForge dashboard until you add this scope to your token.
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                Anthropic Integration (Claude)
                            </CardTitle>
                            <CardDescription>
                                Internal AI Engine. REQUIRED for all agents to function.
                            </CardDescription>
                        </div>
                        {keysStatus.anthropic === 'valid' ? (
                            <div className="flex items-center gap-2 text-sm text-green-500 bg-green-500/10 px-3 py-1.5 rounded-full font-medium">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Configured & Valid</span>
                            </div>
                        ) : keysStatus.anthropic === 'invalid' ? (
                            <div className="flex items-center gap-2 text-sm text-red-500 bg-red-500/10 px-3 py-1.5 rounded-full font-medium" title="Key is invalid, or the billing account has no credits/quota.">
                                <XCircle className="w-4 h-4" />
                                <span>Invalid or No Credits</span>
                            </div>
                        ) : settings.anthropicApiKey ? (
                            <div className="flex items-center gap-2 text-sm text-yellow-500 bg-yellow-500/10 px-3 py-1.5 rounded-full font-medium">
                                <Zap className="w-4 h-4" />
                                <span>Untested</span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 text-sm text-[var(--muted-foreground)] bg-[var(--muted)] px-3 py-1.5 rounded-full font-medium">
                                <XCircle className="w-4 h-4" />
                                <span>Missing API Key</span>
                            </div>
                        )}
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Anthropic API Key (sk-ant-...)</label>
                        <Input
                            value={settings.anthropicApiKey || ''}
                            onChange={(e) => handleChange('anthropicApiKey', e.target.value)}
                            placeholder="sk-ant-api03-..."
                            type="password"
                        />
                        <p className="text-xs text-muted-foreground">
                            Your key is stored securely. We recommend using a key with <code>claude-3-5-sonnet-20240620</code> access.
                        </p>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Slack Integration</CardTitle>
                    <CardDescription>
                        Receive notifications in your Slack workspace.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Webhook URL</label>
                        <Input
                            value={settings.slackWebhookUrl || ''}
                            onChange={(e) => handleChange('slackWebhookUrl', e.target.value)}
                            placeholder="https://hooks.slack.com/services/..."
                            type="password"
                        />
                        <p className="text-xs text-muted-foreground">
                            Create an Incoming Webhook in your Slack App settings.
                        </p>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Telegram Integration</CardTitle>
                    <CardDescription>
                        Receive notifications via Telegram Bot.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Bot Token</label>
                        <Input
                            value={settings.telegramBotToken || ''}
                            onChange={(e) => handleChange('telegramBotToken', e.target.value)}
                            placeholder="123456789:ABCDefGHIjk..."
                            type="password"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Chat ID</label>
                        <Input
                            value={settings.telegramChatId || ''}
                            onChange={(e) => handleChange('telegramChatId', e.target.value)}
                            placeholder="-1001234567890"
                        />
                        <p className="text-xs text-muted-foreground">
                            The ID of the chat or channel where the bot should send messages.
                        </p>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle>OpenAI Integration</CardTitle>
                            <CardDescription>
                                Configure your OpenAI API Key for custom agents (optional override).
                            </CardDescription>
                        </div>
                        {keysStatus.openai === 'valid' ? (
                            <div className="flex items-center gap-2 text-sm text-green-500 bg-green-500/10 px-3 py-1.5 rounded-full font-medium">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Configured & Valid</span>
                            </div>
                        ) : keysStatus.openai === 'invalid' ? (
                            <div className="flex items-center gap-2 text-sm text-red-500 bg-red-500/10 px-3 py-1.5 rounded-full font-medium" title="Key is invalid, or the billing account has no credits/quota.">
                                <XCircle className="w-4 h-4" />
                                <span>Invalid or No Credits</span>
                            </div>
                        ) : settings.openaiApiKey ? (
                            <div className="flex items-center gap-2 text-sm text-yellow-500 bg-yellow-500/10 px-3 py-1.5 rounded-full font-medium">
                                <Zap className="w-4 h-4" />
                                <span>Untested</span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 text-sm text-[var(--muted-foreground)] bg-[var(--muted)] px-3 py-1.5 rounded-full font-medium">
                                <XCircle className="w-4 h-4" />
                                <span>Missing API Key</span>
                            </div>
                        )}
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">API Key</label>
                        <Input
                            value={settings.openaiApiKey || ''}
                            onChange={(e) => handleChange('openaiApiKey', e.target.value)}
                            placeholder="sk-..."
                            type="password"
                        />
                    </div>
                </CardContent>
            </Card>

            <div className="flex justify-end">
                <Button type="submit" disabled={isLoading}>
                    {isLoading ? 'Saving...' : 'Save All Changes'}
                </Button>
            </div>
        </form >
    );
}
