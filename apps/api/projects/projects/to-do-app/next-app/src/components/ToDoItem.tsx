import React from 'react';
import { Todo } from '../types/todo';

interface Props {
  todo: Todo;
}

const ToDoItem: React.FC<Props> = ({ todo }) => {
  const handleDelete = async () => {
    try {
      await fetch('/api/todos', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(todo),
      });
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div>
      <h2>{todo.title}</h2>
      <p>{todo.description}</p>
      <button onClick={handleDelete}>Delete</button>
    </div>
  );
};

export default ToDoItem;