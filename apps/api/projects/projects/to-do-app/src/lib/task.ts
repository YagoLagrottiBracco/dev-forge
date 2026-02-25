import { Prisma, Task } from "@prisma/client";
import { prisma } from "./prisma";

export class TaskService {
  async createTask(data: Prisma.TaskCreateInput): Promise<Task> {
    return prisma.task.create({ data });
  }

  async getTasks(): Promise<Task[]> {
    return prisma.task.findMany();
  }

  async getTaskById(id: string): Promise<Task | null> {
    return prisma.task.findUnique({ where: { id } });
  }

  async updateTask(id: string, data: Prisma.TaskUpdateInput): Promise<Task> {
    return prisma.task.update({
      where: { id },
      data,
    });
  }

  async deleteTask(id: string): Promise<Task> {
    return prisma.task.delete({ where: { id } });
  }
}