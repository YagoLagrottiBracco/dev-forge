import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCreateTask } from '@/hooks/useCreateTask';
import { Task } from '@/types/task';

const NewTaskPage = () => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const { createTask, isLoading, error } = useCreateTask();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      return;
    }

    const newTask: Task = {
      title,
      description,
      dueDate: dueDate || new Date(),
      completed: false,
    };

    try {
      await createTask(newTask);
      router.push('/');
    } catch (err) {
      console.error('Error creating task:', err);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-8">
      <h1 className="text-2xl font-bold mb-4">Create New Task</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="title" className="block font-medium mb-1">
            Title
          </label>
          <input
            type="text"
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <div>
          <label htmlFor="description" className="block font-medium mb-1">
            Description
          </label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label htmlFor="dueDate" className="block font-medium mb-1">
            Due Date
          </label>
          <input
            type="date"
            id="dueDate"
            value={dueDate?.toISOString().slice(0, 10) || ''}
            onChange={(e) =>
              setDueDate(e.target.value ? new Date(e.target.value) : null)
            }
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          type="submit"
          className="w-full bg-blue-500 text-white font-medium py-2 px-4 rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={isLoading}
        >
          {isLoading ? 'Creating...' : 'Create Task'}
        </button>
        {error && (
          <div className="text-red-500 font-medium">
            Error creating task: {error.message}
          </div>
        )}
      </form>
    </div>
  );
};

export default NewTaskPage;