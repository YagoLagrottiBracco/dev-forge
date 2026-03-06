import type { CreateTaskDTO } from '@dev-forge/shared';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
    const headers: Record<string, string> = {
        ...(options?.headers as Record<string, string>),
    };

    const token = localStorage.getItem('token');
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    if (options?.body && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
    });

    if (!res.ok) {
        const error = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(error.message || `API Error: ${res.status}`);
    }

    // Handle empty response (e.g. DELETE 204)
    if (res.status === 204) return {} as T;

    // Check if response has content
    const text = await res.text();
    return text ? JSON.parse(text) : {} as T;
}

export const api = {
    // ─── Projects ──────────────────────────────
    projects: {
        list: () => request<any[]>('/projects'),
        listAvailable: () => request<any[]>('/projects/available'),
        import: (data: any) => request<any>('/projects/import', { method: 'POST', body: JSON.stringify(data) }),
        importFromGithub: (data: any) => request<any>('/projects/import-github', { method: 'POST', body: JSON.stringify(data) }),
        get: (id: string) => request<any>(`/projects/${id}`),
        create: (data: any) => request<any>('/projects', { method: 'POST', body: JSON.stringify(data) }),
        update: (id: string, data: any) => request<any>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
        delete: (id: string, deleteGithubRepo?: boolean) => request<void>(`/projects/${id}${deleteGithubRepo ? '?deleteGithubRepo=true' : ''}`, { method: 'DELETE' }),
        commit: (id: string, message: string) => request<any>(`/projects/${id}/commit`, { method: 'POST', body: JSON.stringify({ message }) }),
        push: (id: string) => request<any>(`/projects/${id}/push`, { method: 'POST' }),
        getGitStatus: (id: string) => request<any>(`/projects/${id}/git-status`),
        getTechStack: (id: string) => request<string[]>(`/projects/${id}/tech-stack`),
        getHealth: (id: string) => request<any>(`/projects/${id}/health`),
        getGithubStatus: () => request<any>('/projects/github/status'),
        getGithubRepos: () => request<any[]>('/projects/github/repos'),
        getUsageMetrics: () => request<any>('/projects/metrics/usage'),
        controlDevServer: (id: string, action: 'start' | 'stop') =>
            request<any>(`/projects/${id}/dev-server`, { method: 'POST', body: JSON.stringify({ action }) }),
        exportProjectAsZip: async (id: string, projectName: string) => {
            const token = localStorage.getItem('token');
            const res = await fetch(`${API_BASE}/projects/${id}/export`, {
                headers: token ? { Authorization: `Bearer ${token}` } : {}
            });
            if (!res.ok) throw new Error('Failed to export project');
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = `${projectName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.zip`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        }
    },

    // ─── Tasks ─────────────────────────────────
    tasks: {
        list: (projectId?: string) => request<any[]>(`/tasks${projectId ? `?projectId=${projectId}` : ''}`),
        get: (id: string) => request<any>(`/tasks/${id}`),
        create: (data: Partial<CreateTaskDTO>) => request<any>('/tasks', { method: 'POST', body: JSON.stringify(data) }),
        update: (id: string, data: Partial<CreateTaskDTO>) => request<any>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
        updateStatus: (id: string, status: string) =>
            request<any>(`/tasks/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
        delete: (id: string) => request<void>(`/tasks/${id}`, { method: 'DELETE' }),
        getRuns: (taskId: string) => request<any[]>(`/tasks/${taskId}/runs`),
        submitCodeReview: (id: string, approved: boolean, feedback?: string) => request<any>(`/tasks/${id}/code-review`, { method: 'POST', body: JSON.stringify({ approved, feedback }) }),
        getFileContent: (taskId: string, filePath: string) =>
            request<{ path: string; content: string }>(`/tasks/${taskId}/files/${filePath}`),
    },

    // ─── Approval ──────────────────────────────
    approval: {
        getSpec: (taskId: string) => request<any>(`/approval/${taskId}`),
        approve: (taskId: string, data?: any) =>
            request<any>(`/approval/${taskId}`, { method: 'POST', body: JSON.stringify({ action: 'approve', ...data }) }),
        reject: (taskId: string, feedback: string) =>
            request<any>(`/approval/${taskId}`, { method: 'POST', body: JSON.stringify({ action: 'reject', feedback }) }),
    },


    // ─── Payment ───────────────────────────────
    payment: {
        getSettings: () => request<any>(`/payment/settings`),
        updateSettings: (data: any) => request<any>(`/payment/settings`, { method: 'PUT', body: JSON.stringify(data) }),
        validateKeys: (data?: any) => request<{ openai: 'valid' | 'invalid' | 'untested', anthropic: 'valid' | 'invalid' | 'untested' }>(`/payment/settings/validate-keys`, { method: 'POST', body: JSON.stringify(data || {}) }),
        createCheckoutSession: (priceId: string, isOneTime?: boolean) => request<{ url: string }>(`/payment/checkout`, { method: 'POST', body: JSON.stringify({ priceId, isOneTime }) }),
        createPortalSession: () => request<{ url: string }>(`/payment/portal`, { method: 'POST' }),
    },

    // ─── Auth ──────────────────────────────────
    auth: {
        login: (data: any) => request<any>(`/auth/login`, { method: 'POST', body: JSON.stringify(data) }),
        register: (data: any) => request<any>(`/auth/register`, { method: 'POST', body: JSON.stringify(data) }),
        getProfile: () => request<any>(`/auth/profile`),
        updateProfile: (data: any) => request<any>(`/auth/profile`, { method: 'PUT', body: JSON.stringify(data) }),
        updatePassword: (data: any) => request<any>(`/auth/password`, { method: 'PUT', body: JSON.stringify(data) }),
    },

    // ─── Agents ────────────────────────────────
    agents: {
        getActive: () => request<any[]>('/agents/active'),
        getStats: () => request<any>('/agents/stats'),
        getSystemHealth: () => request<any>('/agents/system-health'),
        stop: (runId: string) => request<void>(`/agents/${runId}/stop`, { method: 'POST' }),
        updateConfig: (projectId: string, config: any) =>
            request<any>('/agents/config', { method: 'PUT', body: JSON.stringify({ projectId, config }) }),
    }
};
