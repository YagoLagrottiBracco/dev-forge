import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDTO, TaskStatus } from '@dev-forge/shared';

@Injectable()
export class TasksService {
    constructor(
        private readonly prisma: PrismaService,
        @InjectQueue('agent-tasks') private readonly agentQueue: Queue,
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

    async create(dto: CreateTaskDTO) {
        return this.prisma.task.create({
            data: {
                projectId: dto.projectId,
                title: dto.title,
                description: dto.description,
                priority: dto.priority || 'MEDIUM',
            },
        });
    }

    async update(id: string, dto: Partial<CreateTaskDTO>) {
        return this.prisma.task.update({
            where: { id },
            data: dto,
        });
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

        // If moving to ARCHITECTING, enqueue the agent job
        if (newStatus === 'ARCHITECTING') {
            await this.agentQueue.add('process-task', {
                taskId: id,
                projectId: task.projectId,
            }, {
                jobId: `task-${id}-${Date.now()}`,
                attempts: 1,
            });
        }

        return updated;
    }

    async remove(id: string) {
        return this.prisma.task.delete({ where: { id } });
    }
}
