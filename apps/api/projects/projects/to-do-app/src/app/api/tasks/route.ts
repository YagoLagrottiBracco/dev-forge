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
  const { title, description, dueDate, completed } = await request.json();
  const validatedTask = taskSchema.parse({ title, description, dueDate, completed });
  const createdTask = await prisma.task.create({ data: validatedTask });
  return NextResponse.json(createdTask);
}

export async function PATCH(request: Request) {
  const { id } = await request.json();
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  const { title, description, dueDate, completed } = await request.json();
  const updatedTask = await prisma.task.update({
    where: { id },
    data: { title, description, dueDate, completed },
  });
  return NextResponse.json(updatedTask);
}

export async function DELETE(request: Request) {
  const { id } = await request.json();
  const deletedTask = await prisma.task.delete({ where: { id } });
  return NextResponse.json(deletedTask);
}