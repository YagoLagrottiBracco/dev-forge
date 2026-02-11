import React from 'react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { Box, Container } from '@mui/material';

const theme = createTheme({
  palette: {
    mode: 'dark',
    background: {
      default: '#1a1d23'
    },
    primary: {
      main: '#3498db'
    }
  }
});

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  return (
    <ThemeProvider theme={theme}>
      <Container sx={{ minHeight: '100vh', background: '#1a1d23' }}>
        <Box component="main" sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
          {children}
        </Box>
      </Container>
    </ThemeProvider>
  );
};

export default Layout;