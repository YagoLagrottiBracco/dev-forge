import React from 'react';
import { Button as TailwindButton } from '@chakra-ui/react';

interface Props {
  children: React.ReactNode;
}

const Button: React.FC<Props> = ({ children }) => {
  const handleClick = () => {
    console.log('Good morning!');
  };

  return (
    <TailwindButton onClick={handleClick}>
      {children}
    </TailwindButton>
  );
};

export default Button;