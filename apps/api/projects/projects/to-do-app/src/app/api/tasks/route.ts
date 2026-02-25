import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const taskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  dueDate: z.date().optional(),
  completed: z.boolean().optional(),
});

export async function GET(request: Request) {
  const tasks = await prisma.task.findMany();
  return NextResponse.json(tasks);
}

export async function POST(request: Request) {
  const body = await request.json();
  const parsedTask = taskSchema.parse(body);

  const task = await prisma.task.create({
    data: parsedTask,
  });

  return NextResponse.json(task);
}

export async function PATCH(request: Request) {
  const { id } = await request.json();
  const body = await request.json();
  const parsedTask = taskSchema.partial().parse(body);

  const task = await prisma.task.update({
    where: { id },
    data: parsedTask,
  });

  return NextResponse.json(task);
}

export async function DELETE(request: Request) {
  const { id } = await request.json();

  await prisma.task.delete({
    where: { id },
  });

  return NextResponse.json({ message: 'Task deleted' });
}