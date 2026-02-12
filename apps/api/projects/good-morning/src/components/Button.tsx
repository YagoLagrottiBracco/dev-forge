import React from 'react';
import { Button as TailwindButton } from '@tailwind/css';

interface Props {
  children: React.ReactNode;
}

const Button: React.FC<Props> = ({ children }) => {
  const handleClick = () => {
    alert('Good Morning!');
  };

  return (
    <TailwindButton
      onClick={handleClick}
      className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
    >
      {children}
    </TailwindButton>
  );
};

export default Button;