import React from '@reactjs/core';
import { Provider } from '@reduxjs/toolkit';
import { store } from './store/index';
import TodoList from './components/TodoList';
import { TodoContextProvider } from './context/TodoContext';

interface TodoItem {
  id: number;
  text: string;
  completed: boolean;
}

const App = () => {
  return (
    <TodoContextProvider>
      <Provider store={store}>
        <TodoList />
      </Provider>
    </TodoContextProvider>
  );
};

export default App;