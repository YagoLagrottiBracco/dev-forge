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
      align="center"
      justify="center"
      minH="100vh"
      bg={colors.primaryColor}
    >
      <Box
        p={8}
        borderRadius={8}
        bg={colors.secondaryColor}
        boxShadow="lg"
        maxW="md"
        w="full"
      >
        {children}
      </Box>
      <Text color={colors.accentColor} mt={4}>
        Footer
      </Text>
    </Flex>
  );
};

export default Layout;