import { notFound } from 'next/navigation';
import { getTask, updateTask, deleteTask } from '@/lib/tasks';
import TaskForm from '@/components/TaskForm';

interface PageProps {
  params: {
    id: string;
  };
}

export default async function TaskPage({ params: { id } }: PageProps) {
  const task = await getTask(id);

  if (!task) {
    return notFound();
  }

  const handleUpdate = async (updatedTask: {
    title: string;
    description: string;
    dueDate: string;
  }) => {
    await updateTask(id, updatedTask);
  };

  const handleDelete = async () => {
    await deleteTask(id);
  };

  return (
    <div>
      <h1>Task Details</h1>
      <TaskForm
        initialValues={{
          title: task.title,
          description: task.description,
          dueDate: task.dueDate.toISOString().slice(0, 10),
        }}
        onSubmit={handleUpdate}
        onDelete={handleDelete}
      />
    </div>
  );
}