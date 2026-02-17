import { Controller, Post, Body, Logger } from '@nestjs/common';
import { VectorStoreService } from './vector-store.service';
import { ConfigService } from '@nestjs/config';

@Controller('vector-store')
export class VectorStoreController {
    private readonly logger = new Logger(VectorStoreController.name);

    constructor(
        private readonly vectorStoreService: VectorStoreService,
        private readonly configService: ConfigService,
    ) { }

    @Post('index')
    async indexCodebase(@Body('path') path?: string) {
        // Default to project root if not specified (assuming running in monorepo root context or configured path)
        const rootPath = path || process.cwd();
        this.logger.log(`Triggering codebase indexing for: ${rootPath}`);

        // Run in background to avoid timeout
        this.vectorStoreService.indexCodebase(rootPath).catch(err => {
            this.logger.error(`Indexing failed: ${err.message}`);
        });

        return { message: 'Indexing started in background.' };
    }
}
