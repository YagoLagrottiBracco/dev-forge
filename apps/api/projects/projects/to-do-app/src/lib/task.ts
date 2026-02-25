import { Prisma, Task } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./prisma";

const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  dueDate: z.date().optional(),
  completed: z.boolean(),
});

export type TaskInput = z.infer<typeof taskSchema>;

export async function createTask(task: TaskInput): Promise<Task> {
  const validatedTask = taskSchema.parse(task);
  return prisma.task.create({
    data: validatedTask,
  });
}

export async function getTasks(): Promise<Task[]> {
  return prisma.task.findMany();
}

export async function getTaskById(id: string): Promise<Task | null> {
  return prisma.task.findUnique({
    where: {
      id,
    },
  });
}

export async function updateTask(id: string, updates: Partial<TaskInput>): Promise<Task> {
  const validatedUpdates = taskSchema.partial().parse(updates);
  return prisma.task.update({
    where: {
      id,
    },
    data: validatedUpdates,
  });
}

export async function deleteTask(id: string): Promise<Task> {
  return prisma.task.delete({
    where: {
      id,
    },
  });
}