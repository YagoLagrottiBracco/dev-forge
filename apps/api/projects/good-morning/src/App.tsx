import React from 'react';
import Button from './components/Button';

function App() {
  const [message, setMessage] = React.useState('Good Morning!');

  const handleClick = () => {
    setMessage('Have a great day!');
  };

  return (
    <div className="text-center">
      <h1 className="text-3xl font-bold">Good Morning</h1>
      <Button onClick={handleClick}>Say Good Morning</Button>
      <p>{message}</p>
    </div>
  );
}

export default App;