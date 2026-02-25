import React from 'react';
import { useRouter } from 'next/router';
import { TaskForm } from '@/components/TaskForm';
import { useCreateTask } from '@/hooks/useCreateTask';

const NewTaskPage: React.FC = () => {
  const router = useRouter();
  const { mutate: createTask, isLoading } = useCreateTask();

  const handleSubmit = async (data: { title: string; description: string; dueDate: Date }) => {
    try {
      await createTask(data);
      router.push('/');
    } catch (error) {
      console.error('Error creating task:', error);
    }
  };

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-2xl font-bold mb-4">Create New Task</h1>
      <TaskForm onSubmit={handleSubmit} isLoading={isLoading} />
    </div>
  );
};

export default NewTaskPage;