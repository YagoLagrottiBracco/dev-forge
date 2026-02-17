import Head from 'next/head';
import { useRouter } todoList, useTodos } from '../components/ToDoItem';

export default function Home() {
  const router = useRouter();
  const todos = useTodos();

  return (
    <div>
      <Head>
        <title>To Do List</title>
      </Head>

      <h1>To Do List</h1>

      <ul>
        {todos.map((todo) => (
          <li key={todo.id}>
            <ToDoItem todo={todo} />
          </li>
        ))}
      </ul>

      <button onClick={() => router.push('/add')}>Add Todo</button>
    </div>
  );
}

export const getServerSideProps = async () => {
  return {
    props: {},
  };
};