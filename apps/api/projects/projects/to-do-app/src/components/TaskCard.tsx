import React from 'react';
import { Task } from '@/types/task';

interface TaskCardProps {
  task: Task;
  onComplete: (task: Task) => void;
  onDelete: (task: Task) => void;
}

const TaskCard: React.FC<TaskCardProps> = ({ task, onComplete, onDelete }) => {
  const handleComplete = () => {
    onComplete(task);
  };

  const handleDelete = () => {
    onDelete(task);
  };

  return (
    <div className="bg-white shadow-md rounded-lg p-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">{task.title}</h3>
        <div className="flex space-x-2">
          <button
            className={`px-2 py-1 rounded-md text-white ${
              task.completed ? 'bg-green-500' : 'bg-gray-500'
            }`}
            onClick={handleComplete}
          >
            {task.completed ? 'Undo' : 'Complete'}
          </button>
          <button
            className="px-2 py-1 rounded-md bg-red-500 text-white"
            onClick={handleDelete}
          >
            Delete
          </button>
        </div>
      </div>
      <p className="mt-2">{task.description}</p>
      <p className="mt-2 text-gray-500">Due: {task.dueDate.toLocaleDateString()}</p>
    </div>
  );
};

export default TaskCard;