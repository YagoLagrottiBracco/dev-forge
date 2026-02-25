// ─── Agent State Types (LangGraph) ────────────────────────

export interface AgentLogEntry {
    timestamp: string;
    node: string;
    level: 'info' | 'warn' | 'error' | 'debug';
    message: string;
    data?: Record<string, unknown>;
}

export interface AgentStep {
    node: string;
    input: Record<string, unknown>;
    output: Record<string, unknown>;
    duration_ms: number;
    timestamp: string;
}

// ─── LLM Provider Config ──────────────────────────────────

export enum LLMProvider {
    ANTHROPIC = 'anthropic',
    OPENAI = 'openai',
}

export interface LLMModelConfig {
    provider: LLMProvider;
    model: string;
    temperature: number;
    maxTokens: number;
    baseUrl?: string;
    apiKey?: string;
}

export interface AgentConfig {
    architect: LLMModelConfig;
    coder: LLMModelConfig;
    visionQA: LLMModelConfig;
}

// ─── Default Configs ──────────────────────────────────────

export const DEFAULT_ANTHROPIC_CONFIG: AgentConfig = {
    architect: {
        provider: LLMProvider.ANTHROPIC,
        model: 'claude-3-5-sonnet-20240620',
        temperature: 0.7,
        maxTokens: 8192,
    },
    coder: {
        provider: LLMProvider.ANTHROPIC,
        model: 'claude-3-5-sonnet-20240620',
        temperature: 0.1,
        maxTokens: 8192,
    },
    visionQA: {
        provider: LLMProvider.ANTHROPIC,
        model: 'claude-3-5-sonnet-20240620',
        temperature: 0.3,
        maxTokens: 4096,
    },
};

export const DEFAULT_API_CONFIG: AgentConfig = {
    architect: {
        provider: LLMProvider.ANTHROPIC,
        model: 'claude-3-5-sonnet-20240620',
        temperature: 0.7,
        maxTokens: 8192,
    },
    coder: {
        provider: LLMProvider.ANTHROPIC,
        model: 'claude-3-5-sonnet-20240620',
        temperature: 0.1,
        maxTokens: 8192,
    },
    visionQA: {
        provider: LLMProvider.ANTHROPIC,
        model: 'claude-3-5-sonnet-20240620',
        temperature: 0.3,
        maxTokens: 4096,
    },
};
