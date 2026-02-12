import React from 'react';
import Button from './components/Button';

interface AppProps {
  message: string;
}

const App: React.FC<AppProps> = ({ message }) => {
  const handleClick = () => {
    console.log(message);
  };

  return (
    <div className="flex justify-center items-center h-screen">
      <Button onClick={handleClick}>Good Morning</Button>
    </div>
  );
};

export default App;