import { Module } from '@nestjs/common';
import { MemoryService } from './memory.service';
import { VectorStoreModule } from '../../vector-store/vector-store.module';

@Module({
    imports: [VectorStoreModule],
    providers: [MemoryService],
    exports: [MemoryService],
})
export class MemoryModule { }
