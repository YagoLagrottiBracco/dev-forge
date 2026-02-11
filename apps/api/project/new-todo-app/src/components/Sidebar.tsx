import React from 'react';
import { Box, Link, Typography } from '@material-ui/core';
import { makeStyles } from '@mui/styles';

const useStyles = makeStyles((theme) => ({
  sidebar: {
    width: '200px',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    padding: theme.spacing(2),
  },
  link: {
    textDecoration: 'none',
    color: theme.palette.primary.main,
  },
}));

interface SidebarProps {}

const Sidebar: React.FC<SidebarProps> = () => {
  const classes = useStyles();

  return (
    <Box className={classes.sidebar}>
      <Link
        className={classes.link}
        to="/"
        variant="h6"
        underline="none"
        color="inherit"
      >
        Home
      </Link>
    </Box>
  );
};

export default Sidebar;