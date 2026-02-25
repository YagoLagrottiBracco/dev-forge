import React from 'react';
import { useRouter } from 'next/router';
import { useMutation, useQueryClient } from 'react-query';
import { TaskFormData, createTask } from '@/services/taskService';
import TaskForm from '@/components/TaskForm';

const NewTaskPage: React.FC = () => {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { mutate: createTaskMutation, isLoading } = useMutation({
    mutationFn: createTask,
    onSuccess: () => {
      queryClient.invalidateQueries('tasks');
      router.push('/');
    },
  });

  const handleSubmit = (formData: TaskFormData) => {
    createTaskMutation(formData);
  };

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-2xl font-bold mb-4">Create New Task</h1>
      <TaskForm onSubmit={handleSubmit} isLoading={isLoading} />
    </div>
  );
};

export default NewTaskPage;