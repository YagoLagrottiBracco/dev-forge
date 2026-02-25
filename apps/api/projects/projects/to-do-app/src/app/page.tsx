import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Task } from '@/lib/task';
import { TaskList } from '@/components/TaskList';

export default async function HomePage() {
  const tasks = await prisma.task.findMany({
    orderBy: {
      dueDate: 'asc',
    },
  });

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-4">To-Do List</h1>
      <TaskList tasks={tasks} />
    </div>
  );
}