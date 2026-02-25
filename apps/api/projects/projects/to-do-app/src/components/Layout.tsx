import React from 'react';
import { Box, Flex, Text } from '@chakra-ui/react';
import { colors } from '../styles/colors';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  return (
    <Flex
      direction="column"
      minH="100vh"
      bg={colors.background}
      color={colors.text}
    >
      <Box as="header" py={4} px={6} bg={colors.primary}>
        <Text fontWeight="bold" fontSize="xl">
          My App
        </Text>
      </Box>
      <Box flex="1" py={8} px={6}>
        {children}
      </Box>
      <Box as="footer" py={4} px={6} bg={colors.primary}>
        <Text fontSize="sm" textAlign="center">
          &copy; 2023 My App. All rights reserved.
        </Text>
      </Box>
    </Flex>
  );
};

export default Layout;