import { Injectable } from '@nestjs/common';
// @ts-ignore
import { StructuredTool } from '@langchain/core/tools';
import { VectorStoreService } from '../../vector-store/vector-store.service';
import { z } from 'zod';

@Injectable()
export class CodebaseSearchTool extends StructuredTool {
    name = 'codebase_search';
    description = 'Search the codebase semantically. Use this to find code by meaning, definition, or functionality. Input check be a search query string.';
    schema = z.object({
        query: z.string().describe('The search query to find relevant code.'),
    });

    constructor(private readonly vectorStoreService: VectorStoreService) {
        super();
    }

    protected async _call({ query }: { query: string }): Promise<string> {
        try {
            const results = await this.vectorStoreService.similaritySearch(query, 5);
            if (results.length === 0) {
                return 'No relevant code found.';
            }

            return results.map(doc => {
                const path = doc.metadata.path || 'unknown';
                return `--- ${path} ---\n${doc.pageContent}\n`;
            }).join('\n');
        } catch (error: any) {
            return `Error searching codebase: ${error.message}`;
        }
    }
}
