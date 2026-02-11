import { createStore, combineReducers } from '@reduxjs/toolkit';
import { TodoItemModel } from './models/TodoItem';
import { TodoListModel } from './models/TodoList';

const initialState = {
  todoItems: [],
};

export const todoReducer = (state = initialState, action) => {
  switch (action.type) {
    case 'ADD_TODO_ITEM':
      return { ...state, todoItems: [...state.todoItems, action.payload] };
    case 'REMOVE_TODO_ITEM':
      return {
        ...state,
        todoItems: state.todoItems.filter((item) => item.id !== action.payload),
      };
    default:
      return state;
  }
};

const rootReducer = combineReducers({
  todoList: todoReducer,
});

export const store = createStore(rootReducer);