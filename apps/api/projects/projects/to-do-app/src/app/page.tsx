import React from 'react';
import { useQuery } from 'react-query';
import { getTasks } from '@/lib/task';
import TaskList from '@/components/TaskList';

const Page = () => {
  const { data: tasks, isLoading, error } = useQuery('tasks', getTasks);

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>Error: {error.message}</div>;
  }

  return (
    <div>
      <h1>To-Do List</h1>
      <TaskList tasks={tasks} />
    </div>
  );
};

export default Page;