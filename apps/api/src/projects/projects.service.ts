import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDTO } from '@dev-forge/shared';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class ProjectsService {
    constructor(private readonly prisma: PrismaService) { }

    async findAll() {
        return this.prisma.project.findMany({
            include: {
                _count: { select: { tasks: true } },
                agentConfig: true,
            },
            orderBy: { createdAt: 'desc' },
        });
    }

    async findOne(id: string) {
        const project = await this.prisma.project.findUnique({
            where: { id },
            include: {
                tasks: { orderBy: { createdAt: 'desc' } },
                agentConfig: true,
            },
        });
        if (!project) throw new NotFoundException(`Project ${id} not found`);
        return project;
    }

    async create(dto: CreateProjectDTO) {
        // Ensure the project directory exists
        const projectPath = path.resolve(dto.pathToLocalRepo);
        await fs.mkdir(projectPath, { recursive: true });

        return this.prisma.project.create({
            data: {
                name: dto.name,
                pathToLocalRepo: projectPath,
                gitDefaultBranch: dto.gitDefaultBranch || 'main',
                maxConcurrentAgents: dto.maxConcurrentAgents || 3,
            },
        });
    }

    async update(id: string, dto: Partial<CreateProjectDTO>) {
        return this.prisma.project.update({
            where: { id },
            data: dto,
        });
    }

    async remove(id: string) {
        return this.prisma.project.delete({
            where: { id },
        });
    }
}
