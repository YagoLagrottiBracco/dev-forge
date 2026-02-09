const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
    const res = await fetch(`${API_BASE}${path}`, {
        headers: {
            'Content-Type': 'application/json',
            ...options?.headers,
        },
        ...options,
    });

    if (!res.ok) {
        const error = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(error.message || `API Error: ${res.status}`);
    }

    return res.json();
}

export const api = {
    // ─── Projects ──────────────────────────────
    projects: {
        list: () => request<any[]>('/projects'),
        get: (id: string) => request<any>(`/projects/${id}`),
        create: (data: any) => request<any>('/projects', { method: 'POST', body: JSON.stringify(data) }),
        update: (id: string, data: any) => request<any>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
        delete: (id: string) => request<void>(`/projects/${id}`, { method: 'DELETE' }),
    },

    // ─── Tasks ─────────────────────────────────
    tasks: {
        list: (projectId?: string) => request<any[]>(`/tasks${projectId ? `?projectId=${projectId}` : ''}`),
        get: (id: string) => request<any>(`/tasks/${id}`),
        create: (data: any) => request<any>('/tasks', { method: 'POST', body: JSON.stringify(data) }),
        update: (id: string, data: any) => request<any>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
        updateStatus: (id: string, status: string) =>
            request<any>(`/tasks/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
        delete: (id: string) => request<void>(`/tasks/${id}`, { method: 'DELETE' }),
    },

    // ─── Approval ──────────────────────────────
    approval: {
        getSpec: (taskId: string) => request<any>(`/approval/${taskId}`),
        approve: (taskId: string) =>
            request<any>(`/approval/${taskId}`, { method: 'POST', body: JSON.stringify({ action: 'approve' }) }),
        reject: (taskId: string, feedback: string) =>
            request<any>(`/approval/${taskId}`, { method: 'POST', body: JSON.stringify({ action: 'reject', feedback }) }),
    },
};
