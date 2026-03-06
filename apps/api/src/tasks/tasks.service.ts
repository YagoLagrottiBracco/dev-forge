import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDTO, TaskStatus } from '@dev-forge/shared';
import { EventsGateway } from '../gateway/events.gateway';
import * as path from 'path';
import * as fs from 'fs/promises';

@Injectable()
export class TasksService {
    constructor(
        private readonly prisma: PrismaService,
        @InjectQueue('agent-tasks') private readonly agentQueue: Queue,
        private readonly gateway: EventsGateway,
    ) { }

    async findAll() {
        return this.prisma.task.findMany({
            include: { spec: true, agentRuns: { orderBy: { startedAt: 'desc' }, take: 1 } },
            orderBy: { createdAt: 'desc' },
        });
    }

    async findByProject(projectId: string) {
        return this.prisma.task.findMany({
            where: { projectId },
            include: { spec: true, agentRuns: { orderBy: { startedAt: 'desc' }, take: 1 } },
            orderBy: { createdAt: 'desc' },
        });
    }

    async findOne(id: string) {
        const task = await this.prisma.task.findUnique({
            where: { id },
            include: {
                spec: true,
                agentRuns: { orderBy: { startedAt: 'desc' } },
                project: true,
            },
        });
        if (!task) throw new NotFoundException(`Task ${id} not found`);
        return task;
    }

    /**
     * Get all agent runs for a task, including persisted logs.
     */
    async findRuns(taskId: string) {
        return this.prisma.agentRun.findMany({
            where: { taskId },
            orderBy: { startedAt: 'desc' },
        });
    }

    /**
     * Read a generated file's content from the project's local repo.
     */
    async readGeneratedFile(taskId: string, filePath: string) {
        const task = await this.prisma.task.findUnique({
            where: { id: taskId },
            include: { project: true },
        });
        if (!task) throw new NotFoundException(`Task ${taskId} not found`);

        // Security: ensure filePath doesn't escape the project directory
        const projectDir = task.project.pathToLocalRepo;
        const resolvedPath = path.resolve(projectDir, filePath);
        if (!resolvedPath.startsWith(path.resolve(projectDir))) {
            throw new BadRequestException('Invalid file path');
        }

        try {
            const content = await fs.readFile(resolvedPath, 'utf-8');
            return { path: filePath, content };
        } catch {
            throw new NotFoundException(`File not found: ${filePath}`);
        }
    }

    async create(dto: CreateTaskDTO) {
        const task = await this.prisma.task.create({
            data: {
                projectId: dto.projectId,
                title: dto.title,
                description: dto.description,
                priority: dto.priority || 'MEDIUM',
            },
        });
        this.gateway.emitTaskCreated(task.projectId, task);
        return task;
    }

    async update(id: string, dto: Partial<CreateTaskDTO>) {
        const updated = await this.prisma.task.update({
            where: { id },
            data: dto,
        });
        const task = await this.prisma.task.findUnique({ where: { id } });
        if (task) this.gateway.emitTaskUpdated(task.projectId, task);
        return updated;
    }

    /**
     * Update task status. Moving to ARCHITECTING triggers the agent queue.
     */
    async updateStatus(id: string, newStatus: TaskStatus) {
        const task = await this.prisma.task.findUnique({ where: { id } });
        if (!task) throw new NotFoundException(`Task ${id} not found`);

        // Validate status transition
        const validTransitions: Record<string, string[]> = {
            TODO: ['ARCHITECTING'],
            ARCHITECTING: ['APPROVAL', 'TODO'],
            APPROVAL: ['CODING', 'ARCHITECTING'],
            CODING: ['QA', 'APPROVAL'],
            QA: ['DONE', 'CODING'],
            DONE: ['TODO'],
        };

        const allowed = validTransitions[task.status] || [];
        if (!allowed.includes(newStatus)) {
            throw new BadRequestException(
                `Cannot transition from ${task.status} to ${newStatus}. Allowed: ${allowed.join(', ')}`,
            );
        }

        const updated = await this.prisma.task.update({
            where: { id },
            data: { status: newStatus },
        });

        this.gateway.emitTaskUpdated(updated.projectId, updated);

        // Trigger Agent:
        // 1. Move to ARCHITECTING -> Start new run
        // 2. Move to CODING -> If was APPROVAL, resume run (assume approved). Else start new run.
        if (newStatus === 'ARCHITECTING') {
            await this.agentQueue.add('process-task', {
                taskId: id,
                projectId: task.projectId,
                action: 'START',
            }, { jobId: `task-${id}-${Date.now()}` });
        } else if (newStatus === 'CODING') {
            if (task.status === 'APPROVAL') {
                await this.agentQueue.add('process-task', {
                    taskId: id,
                    projectId: task.projectId,
                    action: 'RESUME',
                    approved: true,
                }, { jobId: `task-resume-${id}-${Date.now()}` });
            } else {
                await this.agentQueue.add('process-task', {
                    taskId: id,
                    projectId: task.projectId,
                    action: 'START',
                }, { jobId: `task-${id}-${Date.now()}` });
            }
        }

        return updated;
    }

    /**
     * Submit human Code Review decision. Sends task back to queue to be resumed.
     */
    async submitCodeReview(id: string, approved: boolean, feedback?: string) {
        const task = await this.prisma.task.findUnique({ where: { id } });
        if (!task || task.status !== 'CODE_REVIEW') {
            throw new BadRequestException(`Task ${id} is not waiting for code review.`);
        }

        const agentRun = await this.prisma.agentRun.findFirst({
            where: { taskId: id, status: 'WAITING_CODE_REVIEW' },
            orderBy: { startedAt: 'desc' }
        });

        if (!agentRun) {
            throw new BadRequestException(`No active agent run waiting for code review on task ${id}`);
        }

        // Trigger Queue to Resume Code Review
        await this.agentQueue.add('process-task', {
            taskId: id,
            projectId: task.projectId,
            action: 'RESUME',
            approved,
            feedback
        }, { jobId: `task-resume-cr-${id}-${Date.now()}` });

        return { success: true, message: 'Code review submitted successfully' };
    }

    async remove(id: string) {
        const task = await this.prisma.task.findUnique({ where: { id } });
        if (!task) throw new NotFoundException(`Task ${id} not found`);
        await this.prisma.task.delete({ where: { id } });
        this.gateway.emitTaskDeleted(task.projectId, id);
        return task;
    }
}
