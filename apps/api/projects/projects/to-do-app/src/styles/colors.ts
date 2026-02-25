import { createTheme } from '@mui/material/styles';

const colors = {
  primary: {
    main: '#7CFC00', // Lime green
    light: '#9AFF33',
    dark: '#5CAA00',
  },
  secondary: {
    main: '#ADFF2F', // Chartreuse
    light: '#C9FF66',
    dark: '#87C400',
  },
  accent: {
    main: '#00FF00', // Bright green
    light: '#66FF66',
    dark: '#00B200',
  },
  background: {
    default: '#F0FFF0', // Honeydew
    paper: '#FFFFFF',
  },
  text: {
    primary: '#333333',
    secondary: '#666666',
  },
};

export const theme = createTheme({
  palette: {
    ...colors,
  },
});

export default colors;