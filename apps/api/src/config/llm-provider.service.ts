import { Injectable } from '@nestjs/common';
import { ChatOllama } from '@langchain/community/chat_models/ollama';
import { ChatOpenAI } from '@langchain/openai';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { LLMModelConfig, LLMProvider } from '@dev-forge/shared';
import { OllamaConfigService } from './ollama.config';

/**
 * Abstraction layer that creates the correct LangChain chat model
 * based on the provider configuration. This is the key to the hybrid
 * Ollama/API strategy — no code changes needed to switch providers.
 */
@Injectable()
export class LLMProviderService {
    constructor(private readonly ollamaConfig: OllamaConfigService) { }

    /**
     * Creates a LangChain chat model instance from config.
     * Supports: Ollama (local), DeepSeek API, Qwen API, any OpenAI-compatible.
     */
    createChatModel(config: LLMModelConfig): BaseChatModel {
        switch (config.provider) {
            case LLMProvider.OLLAMA:
                return new ChatOllama({
                    baseUrl: config.baseUrl || this.ollamaConfig.ollamaBaseUrl,
                    model: config.model,
                    temperature: config.temperature,
                    numCtx: config.maxTokens,
                    // 5 min timeout — Ollama may need time to load the model into VRAM
                    timeout: 300000,
                } as any);

            case LLMProvider.DEEPSEEK_API:
            case LLMProvider.QWEN_API:
            case LLMProvider.OPENAI_COMPATIBLE:
                return new ChatOpenAI({
                    openAIApiKey: config.apiKey,
                    modelName: config.model,
                    temperature: config.temperature,
                    maxTokens: config.maxTokens,
                    configuration: {
                        baseURL: config.baseUrl,
                    },
                });

            default:
                throw new Error(`Unknown LLM provider: ${config.provider}`);
        }
    }
}
