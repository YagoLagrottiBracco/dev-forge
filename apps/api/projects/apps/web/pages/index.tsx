import { NextPage } from 'next';
import { useEffect, useState } from 'react';
import { Task } from '../types';
import { fetcher } from '../utils/fetcher';

const IndexPage: NextPage = () => {
  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    const fetchTasks = async () => {
      try {
        const data = await fetcher<Task[]>('/api/tasks');
        setTasks(data);
      } catch (error) {
        console.error('Error fetching tasks:', error);
      }
    };

    fetchTasks();
  }, []);

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-4xl font-bold mb-4">Welcome to the To-Do App</h1>
      <p className="text-lg mb-8">
        This is a simple to-do application built with NestJS and NextJS.
      </p>

      <div className="bg-white shadow-md rounded-lg p-6">
        <h2 className="text-2xl font-bold mb-4">Your Tasks</h2>
        {tasks.length === 0 ? (
          <p>No tasks found.</p>
        ) : (
          <ul className="space-y-4">
            {tasks.map((task) => (
              <li
                key={task.id}
                className="bg-gray-100 rounded-lg p-4 flex justify-between items-center"
              >
                <div>
                  <h3 className="text-lg font-medium">{task.title}</h3>
                  <p className="text-gray-600">{task.description}</p>
                </div>
                <div>
                  <span
                    className={`px-2 py-1 rounded-full text-sm ${
                      task.completed
                        ? 'bg-green-200 text-green-800'
                        : 'bg-yellow-200 text-yellow-800'
                    }`}
                  >
                    {task.completed ? 'Completed' : 'Pending'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default IndexPage;