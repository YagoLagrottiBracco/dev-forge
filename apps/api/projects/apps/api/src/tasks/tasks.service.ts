import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task } from '@prisma/client';

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  async create(createTaskDto: CreateTaskDto): Promise<Task> {
    const { title, description, userId } = createTaskDto;
    return this.prisma.task.create({
      data: {
        title,
        description,
        userId,
        completed: false,
      },
    });
  }

  async findAll(userId: string): Promise<Task[]> {
    return this.prisma.task.findMany({
      where: {
        userId,
      },
    });
  }

  async findOne(id: string, userId: string): Promise<Task | null> {
    return this.prisma.task.findFirst({
      where: {
        id,
        userId,
      },
    });
  }

  async update(id: string, userId: string, updateTaskDto: UpdateTaskDto): Promise<Task> {
    const { title, description, completed } = updateTaskDto;
    return this.prisma.task.update({
      where: {
        id,
      },
      data: {
        title,
        description,
        completed,
      },
    });
  }

  async remove(id: string, userId: string): Promise<Task> {
    return this.prisma.task.delete({
      where: {
        id,
      },
    });
  }
}