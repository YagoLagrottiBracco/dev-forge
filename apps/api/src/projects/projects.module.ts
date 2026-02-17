import { Module } from '@nestjs/common';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { GitHubService } from './github.service';

@Module({
    controllers: [ProjectsController],
    providers: [ProjectsService, GitHubService],
    exports: [ProjectsService, GitHubService],
})
export class ProjectsModule { }
