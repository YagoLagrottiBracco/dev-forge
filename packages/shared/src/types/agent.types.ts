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
    OLLAMA = 'ollama',
    DEEPSEEK_API = 'deepseek_api',
    QWEN_API = 'qwen_api',
    OPENAI_COMPATIBLE = 'openai_compatible',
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

export const DEFAULT_OLLAMA_CONFIG: AgentConfig = {
    architect: {
        provider: LLMProvider.OLLAMA,
        model: 'llama3.2',
        temperature: 0.7,
        maxTokens: 4096, // Reduced for GTX 1050 (4GB VRAM)
    },
    coder: {
        provider: LLMProvider.OLLAMA,
        model: 'llama3.2', // Using same model to save VRAM on context switching
        temperature: 0.1,
        maxTokens: 4096, // Reduced for GTX 1050 (4GB VRAM)
    },
    visionQA: {
        provider: LLMProvider.OLLAMA,
        model: 'llama3.2', // Fallback to same model (no vision, text-only QA)
        temperature: 0.3,
        maxTokens: 2048,
    },
};

export const DEFAULT_API_CONFIG: AgentConfig = {
    architect: {
        provider: LLMProvider.DEEPSEEK_API,
        model: 'deepseek-reasoner',
        temperature: 0.7,
        maxTokens: 32768,
        baseUrl: 'https://api.deepseek.com',
    },
    coder: {
        provider: LLMProvider.QWEN_API,
        model: 'qwen2.5-coder-32b-instruct',
        temperature: 0.1,
        maxTokens: 32768,
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    },
    visionQA: {
        provider: LLMProvider.OLLAMA,
        model: 'llava:34b',
        temperature: 0.3,
        maxTokens: 4096,
    },
};
