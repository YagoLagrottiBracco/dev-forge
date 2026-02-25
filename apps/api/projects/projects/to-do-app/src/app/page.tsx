import React from 'react';
import { useQuery } from 'react-query';
import TaskCard from '@/components/TaskCard';
import { Task } from '@/types';

const fetchTasks = async (): Promise<Task[]> => {
  // Fetch tasks from the server
  const response = await fetch('/api/tasks');
  return await response.json();
};

const Page: React.FC = () => {
  const { data: tasks, isLoading, error } = useQuery<Task[]>('tasks', fetchTasks);

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>Error: {(error as Error).message}</div>;
  }

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-4">Task List</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {tasks?.map((task) => (
          <TaskCard key={task.id} task={task} />
        ))}
      </div>
    </div>
  );
};

export default Page;