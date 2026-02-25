import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Task } from '@prisma/client';

interface PageProps {
  params: {
    id: string;
  };
}

export default async function TaskPage({ params: { id } }: PageProps) {
  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      user: true,
    },
  });

  if (!task) {
    notFound();
  }

  return (
    <div>
      <h1>{task.title}</h1>
      <p>{task.description}</p>
      <p>Due Date: {task.dueDate.toLocaleDateString()}</p>
      <p>Completed: {task.completed ? 'Yes' : 'No'}</p>
      <p>Assigned to: {task.user.name}</p>
    </div>
  );
}