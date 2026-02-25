import React from 'react';
import { Task } from '@/types/task';

interface TaskCardProps {
  task: Task;
  onDelete: (id: string) => void;
  onComplete: (id: string) => void;
}

const TaskCard: React.FC<TaskCardProps> = ({ task, onDelete, onComplete }) => {
  return (
    <div className="bg-white shadow-md rounded-lg p-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">{task.title}</h3>
        <div className="flex space-x-2">
          <button
            className={`px-2 py-1 rounded-md text-white ${
              task.completed
                ? 'bg-green-500 hover:bg-green-600'
                : 'bg-blue-500 hover:bg-blue-600'
            }`}
            onClick={() => onComplete(task.id)}
          >
            {task.completed ? 'Undo' : 'Complete'}
          </button>
          <button
            className="px-2 py-1 bg-red-500 hover:bg-red-600 rounded-md text-white"
            onClick={() => onDelete(task.id)}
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