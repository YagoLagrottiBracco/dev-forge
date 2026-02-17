import Head from 'next/head';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import ToDoItem from '../components/ToDoItem';

const ToDoList = () => {
  const router = useRouter();
  const [todos, setTodos] = useState([]);

  useEffect(() => {
    const fetchTodos = async () => {
      try {
        const response = await fetch('/api/todos');
        if (!response.ok) throw new Error('Failed to fetch todos');
        const data = await response.json();
        setTodos(data);
      } catch (error) {
        console.error(error);
      }
    };
    fetchTodos();
  }, []);

  return (
    <div>
      <Head>
        <title>Todo List</title>
      </Head>
      <h1>Todo List</h1>
      <ul>
        {todos.map((todo, index) => (
          <ToDoItem key={index} todo={todo} />
        ))}
      </ul>
    </div>
  );
};

export default ToDoList;