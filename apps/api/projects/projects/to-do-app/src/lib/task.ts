import { Prisma } from '@prisma/client';
import { z } from 'zod';

const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  dueDate: z.date(),
  completed: z.boolean(),
  userId: z.string(),
});

export type Task = z.infer<typeof taskSchema>;

export class TaskService {
  constructor(private prisma: Prisma.Client) {}

  async createTask(task: Omit<Task, 'id'>): Promise<Task> {
    const newTask = await this.prisma.task.create({
      data: {
        ...task,
        id: crypto.randomUUID(),
      },
    });

    return taskSchema.parse(newTask);
  }

  async getTasks(userId: string): Promise<Task[]> {
    const tasks = await this.prisma.task.findMany({
      where: {
        userId,
      },
    });

    return tasks.map((task) => taskSchema.parse(task));
  }

  async getTaskById(id: string): Promise<Task | null> {
    const task = await this.prisma.task.findUnique({
      where: {
        id,
      },
    });

    if (!task) {
      return null;
    }

    return taskSchema.parse(task);
  }

  async updateTask(id: string, updates: Partial<Omit<Task, 'id'>>): Promise<Task> {
    const updatedTask = await this.prisma.task.update({
      where: {
        id,
      },
      data: updates,
    });

    return taskSchema.parse(updatedTask);
  }

  async deleteTask(id: string): Promise<void> {
    await this.prisma.task.delete({
      where: {
        id,
      },
    });
  }
}