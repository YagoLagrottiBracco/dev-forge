import React from 'react';
import { Button } from './components/Button';
import { AppContainer } from './App';

function App() {
  const [time, setTime] = React.useState('Good Morning');

  const handleButtonClick = () => {
    const currentTime = new Date().toLocaleTimeString();
    setTime(currentTime);
  };

  return (
    <AppContainer>
      <Button onClick={handleButtonClick}>Click Me</Button>
      <p>{time}</p>
    </AppContainer>
  );
}

export default App;