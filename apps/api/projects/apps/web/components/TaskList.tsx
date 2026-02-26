import React, { useState, useEffect } from 'react';
import { Task } from '../types';

interface TaskListProps {
  tasks: Task[];
  onTaskComplete: (task: Task) => void;
  onTaskDelete: (task: Task) => void;
}

const TaskList: React.FC<TaskListProps> = ({ tasks, onTaskComplete, onTaskDelete }) => {
  const [completedTasks, setCompletedTasks] = useState<Task[]>([]);
  const [incompleteTasks, setIncompleteTasks] = useState<Task[]>([]);

  useEffect(() => {
    const completed = tasks.filter((task) => task.completed);
    const incomplete = tasks.filter((task) => !task.completed);
    setCompletedTasks(completed);
    setIncompleteTasks(incomplete);
  }, [tasks]);

  const handleTaskComplete = (task: Task) => {
    onTaskComplete(task);
  };

  const handleTaskDelete = (task: Task) => {
    onTaskDelete(task);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold mb-2">Incomplete Tasks</h2>
        {incompleteTasks.length === 0 ? (
          <p className="text-gray-500">No incomplete tasks</p>
        ) : (
          <ul className="space-y-2">
            {incompleteTasks.map((task) => (
              <li
                key={task.id}
                className="bg-white shadow-md rounded-md p-4 flex justify-between items-center"
              >
                <div>
                  <h3 className="text-lg font-medium">{task.title}</h3>
                  <p className="text-gray-500">{task.description}</p>
                </div>
                <div className="space-x-2">
                  <button
                    className="bg-green-500 hover:bg-green-600 text-white px-3 py-2 rounded-md"
                    onClick={() => handleTaskComplete(task)}
                  >
                    Complete
                  </button>
                  <button
                    className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-md"
                    onClick={() => handleTaskDelete(task)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="text-lg font-bold mb-2">Completed Tasks</h2>
        {completedTasks.length === 0 ? (
          <p className="text-gray-500">No completed tasks</p>
        ) : (
          <ul className="space-y-2">
            {completedTasks.map((task) => (
              <li
                key={task.id}
                className="bg-white shadow-md rounded-md p-4 flex justify-between items-center"
              >
                <div>
                  <h3 className="text-lg font-medium line-through">{task.title}</h3>
                  <p className="text-gray-500 line-through">{task.description}</p>
                </div>
                <div className="space-x-2">
                  <button
                    className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-md"
                    onClick={() => handleTaskDelete(task)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default TaskList;