import Head from 'next/head';
import { TodoItem } from '../components/ToDoItem';

export default function Home() {
  return (
    <div>
      <Head>
        <title>Todo List</title>
      </Head>
      <h1>Todo List</h1>
      <button onClick={() => console.log('Button clicked!')}>Click me!</button>
      <ToDoItem />
    </div>
  );
}

export const getServerSideProps = async () => {
  try {
    // TO DO: implement logic to fetch todos from MongoDB Atlas
    return {
      props: {},
    };
  } catch (error) {
    console.error(error);
    return {
      props: {},
    };
  }
};