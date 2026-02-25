// Type declarations for @langchain packages that use ESM exports maps
// not supported by TypeScript's "node" module resolution.
// At runtime, Node.js CJS require() resolves these correctly.

declare module '@langchain/core/messages' {
    export class BaseMessage {
        content: string | any[];
        constructor(content: string | any[]);
    }
    export class HumanMessage extends BaseMessage {
        constructor(content: string | { content: any[] });
    }
    export class SystemMessage extends BaseMessage {
        constructor(content: string);
    }
    export class AIMessage extends BaseMessage {
        tool_calls?: Array<{ name: string; args: any; id?: string }>;
    }
}

declare module '@langchain/core/language_models/chat_models' {
    import { BaseMessage } from '@langchain/core/messages';

    export abstract class BaseChatModel {
        invoke(messages: BaseMessage[]): Promise<any>;
        bindTools?(tools: any[]): any;
    }
}

declare module '@langchain/core/tools' {
    export class DynamicStructuredTool {
        name: string;
        constructor(config: {
            name: string;
            description: string;
            schema: any;
            func: (...args: any[]) => Promise<any>;
        });
        invoke(args: any): Promise<any>;
    }
}

declare module '@langchain/langgraph' {
    export function Annotation<T>(config?: any): any;
    export namespace Annotation {
        function Root(schema: Record<string, any>): any;
    }
    export class StateGraph<T = any> {
        constructor(annotation: any);
        addNode(name: string, fn: any): this;
        addEdge(from: string, to: string): this;
        addConditionalEdges(from: string, fn: any, map?: Record<string, string>): this;
        compile(config?: any): any;
    }
    export class MemorySaver {
        constructor();
    }
    export const START: string;
    export const END: string;
}

declare module '@langchain/langgraph-checkpoint' {
    export class MemorySaver {
        constructor();
    }
}


declare module '@langchain/openai' {
    import { BaseChatModel } from '@langchain/core/language_models/chat_models';

    export class ChatOpenAI extends BaseChatModel {
        constructor(config: {
            openAIApiKey?: string;
            modelName?: string;
            temperature?: number;
            maxTokens?: number;
            configuration?: { baseURL?: string;[key: string]: any };
            [key: string]: any;
        });
    }

    export class OpenAIEmbeddings {
        constructor(config: {
            openAIApiKey?: string;
            modelName?: string;
            [key: string]: any;
        });
        embedDocuments(documents: string[]): Promise<number[][]>;
        embedQuery(document: string): Promise<number[]>;
    }
}

declare module '@langchain/community/vectorstores/pgvector' {
    export class PGVectorStore {
        constructor(embeddings: any, config: any);
        ensureTableInDatabase(): Promise<void>;
        addDocuments(docs: any[]): Promise<void>;
        similaritySearch(query: string, k?: number, filter?: Record<string, any>): Promise<any[]>;
    }
}

declare module '@langchain/core/documents' {
    export class Document {
        pageContent: string;
        metadata: Record<string, any>;
        constructor(fields: { pageContent: string; metadata?: Record<string, any> });
    }
}

declare module '@langchain/textsplitters' {
    export class RecursiveCharacterTextSplitter {
        constructor(fields?: Partial<{
            chunkSize: number;
            chunkOverlap: number;
            keepSeparator: boolean;
            separators: string[];
        }>);
        static fromLanguage(language: string, options: any): RecursiveCharacterTextSplitter;
        createDocuments(texts: string[], metadatas?: Record<string, any>[]): Promise<any[]>;
    }
}
