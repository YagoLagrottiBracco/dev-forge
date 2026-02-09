import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
    LLMProvider,
    LLMModelConfig,
    AgentConfig,
    DEFAULT_OLLAMA_CONFIG,
    DEFAULT_API_CONFIG,
} from '@dev-forge/shared';

/**
 * Ollama & LLM Provider configuration.
 * Centralizes all LLM settings: base URLs, models, temperatures, context windows.
 */
@Injectable()
export class OllamaConfigService {
    constructor(private readonly config: ConfigService) { }

    get ollamaBaseUrl(): string {
        return this.config.get<string>('OLLAMA_BASE_URL', 'http://localhost:11434');
    }

    get deepseekApiKey(): string {
        return this.config.get<string>('DEEPSEEK_API_KEY', '');
    }

    get deepseekBaseUrl(): string {
        return this.config.get<string>('DEEPSEEK_BASE_URL', 'https://api.deepseek.com');
    }

    get qwenApiKey(): string {
        return this.config.get<string>('QWEN_API_KEY', '');
    }

    get qwenBaseUrl(): string {
        return this.config.get<string>(
            'QWEN_BASE_URL',
            'https://dashscope.aliyuncs.com/compatible-mode/v1',
        );
    }

    get llmProvider(): string {
        return this.config.get<string>('LLM_PROVIDER', 'ollama');
    }

    get projectsBasePath(): string {
        return this.config.get<string>('PROJECTS_BASE_PATH', './projects');
    }

    /**
     * Returns the default agent config based on the LLM_PROVIDER env var.
     * Can be overridden per-project via the AgentConfig model in DB.
     */
    getDefaultAgentConfig(): AgentConfig {
        if (this.llmProvider === 'api') {
            return {
                ...DEFAULT_API_CONFIG,
                architect: {
                    ...DEFAULT_API_CONFIG.architect,
                    baseUrl: this.deepseekBaseUrl,
                    apiKey: this.deepseekApiKey,
                },
                coder: {
                    ...DEFAULT_API_CONFIG.coder,
                    baseUrl: this.qwenBaseUrl,
                    apiKey: this.qwenApiKey,
                },
            };
        }

        return {
            ...DEFAULT_OLLAMA_CONFIG,
            architect: {
                ...DEFAULT_OLLAMA_CONFIG.architect,
                baseUrl: this.ollamaBaseUrl,
            },
            coder: {
                ...DEFAULT_OLLAMA_CONFIG.coder,
                baseUrl: this.ollamaBaseUrl,
            },
            visionQA: {
                ...DEFAULT_OLLAMA_CONFIG.visionQA,
                baseUrl: this.ollamaBaseUrl,
            },
        };
    }

    /**
     * Builds an LLMModelConfig from a database AgentConfig record,
     * filling in API keys and base URLs from env.
     */
    buildModelConfig(
        provider: LLMProvider,
        model: string,
        temperature: number,
        maxTokens: number,
    ): LLMModelConfig {
        const config: LLMModelConfig = { provider, model, temperature, maxTokens };

        switch (provider) {
            case LLMProvider.OLLAMA:
                config.baseUrl = this.ollamaBaseUrl;
                break;
            case LLMProvider.DEEPSEEK_API:
                config.baseUrl = this.deepseekBaseUrl;
                config.apiKey = this.deepseekApiKey;
                break;
            case LLMProvider.QWEN_API:
                config.baseUrl = this.qwenBaseUrl;
                config.apiKey = this.qwenApiKey;
                break;
            case LLMProvider.OPENAI_COMPATIBLE:
                // Custom base URL expected in model config
                break;
        }

        return config;
    }
}
