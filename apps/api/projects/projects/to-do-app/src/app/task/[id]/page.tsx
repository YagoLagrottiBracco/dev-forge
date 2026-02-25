import { notFound } from 'next/navigation';
import { Task } from '@/lib/task';
import { getTaskById } from '@/lib/api';

interface PageProps {
  params: {
    id: string;
  };
}

export default async function TaskPage({ params: { id } }: PageProps) {
  const task = await getTaskById(id);

  if (!task) {
    notFound();
  }

  return (
    <div>
      <h1>{task.title}</h1>
      <p>{task.description}</p>
      <p>Due Date: {task.dueDate.toLocaleDateString()}</p>
      <p>Completed: {task.completed ? 'Yes' : 'No'}</p>
    </div>
  );
}