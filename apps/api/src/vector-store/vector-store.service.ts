import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OpenAIEmbeddings } from '@langchain/openai';
import { PGVectorStore } from '@langchain/community/vectorstores/pgvector';
import { Pool } from 'pg';
import { Document } from '@langchain/core/documents';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class VectorStoreService implements OnModuleInit {
    private readonly logger = new Logger(VectorStoreService.name);
    private vectorStore: PGVectorStore;
    private embeddings: OpenAIEmbeddings;
    private pool: Pool;

    constructor(
        private readonly configService: ConfigService,
        private readonly prisma: PrismaService,
    ) {
        const connectionString = this.configService.get<string>('DATABASE_URL');

        const dbConfig = connectionString ? { connectionString } : {
            host: process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.DB_PORT || '5432', 10),
            user: process.env.DB_USER || 'devforge',
            password: process.env.DB_PASSWORD || 'devforge',
            database: process.env.DB_NAME || 'devforge',
        };

        this.pool = new Pool(dbConfig);
    }

    async onModuleInit() {
        try {
            // Enable pgvector extension
            const client = await this.pool.connect();
            try {
                await client.query('CREATE EXTENSION IF NOT EXISTS vector');
            } finally {
                client.release();
            }

            // Fetch keys from DB
            const settings = await this.prisma.systemSettings.findFirst();
            const openAiKey = settings?.openaiApiKey || this.configService.get<string>('OPENAI_API_KEY');

            if (!openAiKey) {
                this.logger.warn('OpenAI API Key for Embeddings not found. Please configure it in Settings -> Integrations.');
            }

            this.embeddings = new OpenAIEmbeddings({
                modelName: 'text-embedding-3-small',
                openAIApiKey: openAiKey || 'sk-proj-...', // Fallback to prevent crash if missing, but will fail on use
            });

            this.vectorStore = new PGVectorStore(this.embeddings, {
                pool: this.pool,
                tableName: 'code_embeddings',
                columns: {
                    idColumnName: 'id',
                    vectorColumnName: 'vector',
                    contentColumnName: 'content',
                    metadataColumnName: 'metadata',
                },
            });

            // Ensure table exists
            await this.vectorStore.ensureTableInDatabase();
            this.logger.log('Vector store initialized and table ensured.');
        } catch (error) {
            this.logger.error('Failed to initialize VectorStore:', error);
        }
    }

    async addDocuments(docs: Document[]) {
        try {
            await this.vectorStore.addDocuments(docs);
            this.logger.log(`Added ${docs.length} documents to vector store.`);
        } catch (error) {
            this.logger.error('Failed to add documents:', error);
            throw error;
        }
    }

    async similaritySearch(query: string, k = 5, filter?: Record<string, any>): Promise<Document[]> {
        return this.vectorStore.similaritySearch(query, k, filter);
    }

    async indexFile(path: string, content: string, metadata: Record<string, any> = {}) {
        const doc = new Document({
            pageContent: content,
            metadata: { ...metadata, path },
        });
        await this.addDocuments([doc]);
    }

    async deleteNotMatching(pathPrefix: string) {
        // Not implemented in MVP, just clear all for now or implement smart sync later
    }

    async clearCodebaseIndex() {
        try {
            // Only delete entries that are NOT ADRs (assuming ADRs have metadata.type = 'adr')
            // Using raw query because vector store delete might be less flexible with JSONB
            await this.pool.query("DELETE FROM code_embeddings WHERE metadata->>'type' IS NULL OR metadata->>'type' != 'adr'");
            this.logger.log('Cleared codebase embeddings from vector store (preserved ADRs).');
        } catch (error) {
            this.logger.error('Failed to clear codebase index:', error);
        }
    }

    async indexCodebase(rootPath: string) {
        this.logger.log(`Indexing codebase at ${rootPath}...`);

        // Clear only codebase entries
        await this.clearCodebaseIndex();

        const { glob } = await import('glob');
        const { RecursiveCharacterTextSplitter } = await import('@langchain/textsplitters');

        // Pattern to match TS/TSX files, ignoring node_modules, dist, etc.
        const files = await glob('**/*.{ts,tsx,md}', {
            cwd: rootPath,
            ignore: ['**/node_modules/**', '**/dist/**', '**/.git/**', '**/test/**', '**/*.spec.ts'],
            absolute: true,
        });

        this.logger.log(`Found ${files.length} files to index.`);

        const splitter = RecursiveCharacterTextSplitter.fromLanguage('js', {
            chunkSize: 2000,
            chunkOverlap: 200,
        });

        const fs = await import('fs/promises');
        let processed = 0;

        for (const file of files) {
            try {
                const content = await fs.readFile(file, 'utf-8');
                const relPath = file.replace(rootPath, '').replace(/\\/g, '/'); // Normalize path

                const docs = await splitter.createDocuments(
                    [content],
                    [{ path: relPath, source: relPath }]
                );

                await this.vectorStore.addDocuments(docs);
                processed++;
                if (processed % 10 === 0) {
                    this.logger.log(`Indexed ${processed}/${files.length} files...`);
                }
            } catch (e) {
                this.logger.warn(`Failed to index file ${file}: ${e}`);
            }
        }

        this.logger.log(`Indexing complete. Processed ${processed} files.`);
        return { processed, total: files.length };
    }
}
