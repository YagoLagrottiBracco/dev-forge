import React from 'react';
import { TodoItemProps } from '../types';

interface Props extends TodoItemProps {}

const ToDoItem: React.FC<Props> = ({ item, onDelete }) => {
  return (
    <div>
      <h2>{item.title}</h2>
      <p>{item.description}</p>
      <button onClick={onDelete}>Delete</button>
    </div>
  );
};

export default ToDoItem;