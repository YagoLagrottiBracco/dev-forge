import React from '@reactjs/core';
import { useSelector, useDispatch } from '@reduxjs/toolkit';
import TodoItemModel from '../models/TodoItem';
import { TodoListContext } from '../store/contexts/TodoListContext';

interface Props {
  todoItem: TodoItemModel;
}

const TodoItem: React.FC<Props> = ({ todoItem }) => {
  const dispatch = useDispatch();
  const todoList = useSelector((state) => state.todoList);

  const handleDelete = () => {
    dispatch(todoList.deleteTodoItem(todoItem.id));
  };

  return (
    <div>
      <h2>{todoItem.title}</h2>
      <p>{todoItem.description}</p>
      <button onClick={handleDelete}>Delete</button>
    </div>
  );
};

export default TodoItem;