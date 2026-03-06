import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDTO, UpdateTaskStatusDTO } from '@dev-forge/shared';

@Controller('tasks')
export class TasksController {
    constructor(private readonly service: TasksService) { }

    @Get()
    findAll(@Query('projectId') projectId?: string) {
        if (projectId) {
            return this.service.findByProject(projectId);
        }
        return this.service.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.service.findOne(id);
    }

    @Get(':id/runs')
    findRuns(@Param('id') id: string) {
        return this.service.findRuns(id);
    }

    @Get(':id/files/*')
    readFile(@Param('id') id: string, @Param('*') filePath: string) {
        return this.service.readGeneratedFile(id, filePath);
    }

    @Post()
    create(@Body() dto: CreateTaskDTO) {
        return this.service.create(dto);
    }

    @Put(':id')
    update(@Param('id') id: string, @Body() dto: Partial<CreateTaskDTO>) {
        return this.service.update(id, dto);
    }

    @Put(':id/status')
    updateStatus(@Param('id') id: string, @Body() dto: UpdateTaskStatusDTO) {
        return this.service.updateStatus(id, dto.status);
    }

    @Post(':id/code-review')
    codeReview(@Param('id') id: string, @Body() body: { approved: boolean; feedback?: string }) {
        return this.service.submitCodeReview(id, body.approved, body.feedback);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.service.remove(id);
    }
}
