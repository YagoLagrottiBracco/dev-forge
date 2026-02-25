import { createTheme } from '@mui/material/styles';

const colors = {
  primary: {
    main: '#8BC34A', // Lime green
    light: '#C5E1A5', // Light lime green
    dark: '#558B2F', // Dark lime green
  },
  secondary: {
    main: '#FFF9C4', // Pale yellow
    light: '#FFFDE7', // Light pale yellow
    dark: '#FFEB3B', // Bright yellow
  },
  accent: {
    main: '#00C853', // Bright lime green
    light: '#69F0AE', // Light bright lime green
    dark: '#00E676', // Dark bright lime green
  },
};

export const theme = createTheme({
  palette: {
    ...colors,
  },
});

export default colors;