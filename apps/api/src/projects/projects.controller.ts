import { Controller, Get, Post, Put, Delete, Body, Param, Query, ParseBoolPipe, Res, StreamableFile, Header } from '@nestjs/common';
import { Response } from 'express';
import { ProjectsService } from './projects.service';
import { GitHubService } from './github.service';
import { CreateProjectDTO } from '@dev-forge/shared';

@Controller('projects')
export class ProjectsController {
    constructor(
        private readonly service: ProjectsService,
        private readonly github: GitHubService,
    ) { }

    @Get()
    findAll() {
        return this.service.findAll();
    }

    @Get('available')
    listAvailable() {
        return this.service.listAvailable();
    }

    @Get('metrics/usage')
    getGlobalUsageMetrics() {
        return this.service.getGlobalUsageMetrics();
    }

    @Get('github/status')
    async getGithubStatus() {
        return this.service.getGithubStatus();
    }

    @Get('github/repos')
    async getGithubRepos() {
        return this.service.getGithubRepos();
    }

    @Post('import')
    import(@Body() dto: { name: string; pathToLocalRepo: string; createGithubRepo?: boolean; isPrivate?: boolean; generateReadme?: boolean }) {
        return this.service.import(dto);
    }

    @Post('import-github')
    importFromGithub(@Body() dto: { repoFullName: string; repoUrl: string; name: string }) {
        return this.service.importFromGithub(dto);
    }

    @Post(':id/commit')
    commit(@Param('id') id: string, @Body() body: { message: string }) {
        return this.service.commit(id, body.message || 'Update from DevForge');
    }

    @Post(':id/push')
    push(@Param('id') id: string) {
        return this.service.push(id);
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.service.findOne(id);
    }

    @Post()
    create(@Body() dto: CreateProjectDTO) {
        return this.service.create(dto);
    }

    @Put(':id')
    update(@Param('id') id: string, @Body() dto: Partial<CreateProjectDTO>) {
        return this.service.update(id, dto);
    }

    @Delete(':id')
    remove(
        @Param('id') id: string,
        @Query('deleteGithubRepo', new ParseBoolPipe({ optional: true })) deleteGithubRepo?: boolean
    ) {
        return this.service.remove(id, deleteGithubRepo);
    }

    @Get(':id/git-status')
    getGitStatus(@Param('id') id: string) {
        return this.service.getGitStatus(id);
    }

    @Get(':id/tech-stack')
    getTechStack(@Param('id') id: string) {
        return this.service.analyzeTechStack(id);
    }

    @Get(':id/health')
    getHealth(@Param('id') id: string) {
        return this.service.getHealth(id);
    }

    @Post(':id/dev-server')
    controlDevServer(@Param('id') id: string, @Body() body: { action: 'start' | 'stop' }) {
        return this.service.controlDevServer(id, body.action);
    }

    @Get(':id/export')
    @Header('Content-Type', 'application/zip')
    async exportProject(@Param('id') id: string, @Res({ passthrough: true }) res: any): Promise<StreamableFile> {
        return this.service.exportProject(id, res);
    }
}
