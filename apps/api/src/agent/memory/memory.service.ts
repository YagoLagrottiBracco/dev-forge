import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { VectorStoreService } from '../../vector-store/vector-store.service';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

@Injectable()
export class MemoryService {
    private readonly logger = new Logger(MemoryService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly vectorStoreService: VectorStoreService,
    ) { }

    /**
     * Save a new Architectural Decision Record (ADR).
     * Automatically indexes it in the Vector Store for semantic retrieval.
     */
    async saveDecision(data: { title: string; content: string; tags: string[]; projectId: string }) {
        this.logger.log(`Saving ADR: ${data.title}`);

        // 1. Save to DB
        const adr = await this.prisma.architecturalDecision.create({
            data: {
                title: data.title,
                content: data.content,
                tags: data.tags,
                projectId: data.projectId,
            },
        });

        // 2. Index in Vector Store
        try {
            const splitter = new RecursiveCharacterTextSplitter({
                chunkSize: 1000,
                chunkOverlap: 100,
            });

            // Contextualize the content with metadata
            const textToIndex = `ADR Title: ${data.title}\nTags: ${data.tags.join(', ')}\nContent:\n${data.content}`;

            const docs = await splitter.createDocuments(
                [textToIndex],
                [{
                    type: 'adr',
                    id: adr.id,
                    projectId: data.projectId,
                    title: data.title
                }]
            );

            await this.vectorStoreService.addDocuments(docs);
            this.logger.log(`Indexed ADR ${adr.id} in Vector Store.`);
        } catch (e) {
            this.logger.error(`Failed to index ADR ${adr.id}: ${e}`);
            // Non-blocking error, core data is safe in Postgres
        }

        return adr;
    }

    /**
     * Retrieve relevant ADRs based on a query (semantic search).
     */
    async searchDecisions(query: string, projectId: string, limit = 3) {
        this.logger.log(`Searching ADRs for query: "${query}"`);

        try {
            // 1. Semantic Search
            // Note: We might get mixed results (code files + ADRs) if they share the same updated collection/table.
            //Ideally, we filter by metadata. The current VectorStoreService might need a filter arg.
            // For MVP, if we use the same store, we'll just get diverse results. 
            // If we want ONLY ADRs, we'd need to filter post-retrieval or implement metadata filtering in VectorStoreService.

            // Let's rely on the semantic relevance for now. The agent can distinguish "This is a file" vs "This is an ADR".
            // A better prompt in VectorStoreService implementation would be to allow filtering metadata.

            const results = await this.vectorStoreService.similaritySearch(query, limit * 2); // Fetch more to filter

            // Filter strictly for ADRs if possible, or just return them. 
            // Since our VectorStore generic implementation might not support metadata filtering in `similaritySearch` call natively without deeper langchain config,
            // we will simulate filtering here if the metadata contains the type.

            const adrResults = results.filter(doc => doc.metadata.type === 'adr');

            return adrResults.map(doc => ({
                id: doc.metadata.id,
                title: doc.metadata.title,
                content: doc.pageContent,
                score: 0, // Langchain generic return might not consistently give score depending on adapter
            })).slice(0, limit);

        } catch (e) {
            this.logger.error(`Failed to search ADRs: ${e}`);
            return [];
        }
    }

    /**
     * List all decisions for a project.
     */
    async getAllDecisions(projectId: string) {
        return this.prisma.architecturalDecision.findMany({
            where: { projectId },
            orderBy: { createdAt: 'desc' },
        });
    }
}
