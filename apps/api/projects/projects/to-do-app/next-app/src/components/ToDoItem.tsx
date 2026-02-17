import React from 'react';
import { TodoItemProps } from '../types';

interface Props {
  todo: TodoItemProps;
}

const ToDoItem = ({ todo }: Props) => {
  const [isCompleted, setIsCompleted] = React.useState(todo.completed);

  const handleToggleCompletion = () => {
    setIsCompleted(!isCompleted);
    todo.completed = !todo.completed;
  };

  return (
    <div className="todo-item">
      <input
        type="checkbox"
        checked={isCompleted}
        onChange={handleToggleCompletion}
      />
      <span style={{ textDecoration: isCompleted ? 'line-through' : 'none' }}>
        {todo.title}
      </span>
      <button onClick={() => todo.remove}>Remove</button>
    </div>
  );
};

export default ToDoItem;