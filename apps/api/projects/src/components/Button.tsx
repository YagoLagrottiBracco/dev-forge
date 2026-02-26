import React, { ButtonHTMLAttributes } from 'react';
import styled from 'styled-components';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
  size?: 'small' | 'medium' | 'large';
}

const StyledButton = styled.button<ButtonProps>`
  padding: ${({ size }) => {
    switch (size) {
      case 'small':
        return '0.5rem 1rem';
      case 'medium':
        return '0.75rem 1.5rem';
      case 'large':
        return '1rem 2rem';
      default:
        return '0.75rem 1.5rem';
    }
  }};
  font-size: ${({ size }) => {
    switch (size) {
      case 'small':
        return '0.875rem';
      case 'medium':
        return '1rem';
      case 'large':
        return '1.125rem';
      default:
        return '1rem';
    }
  }};
  background-color: ${({ variant }) => {
    switch (variant) {
      case 'primary':
        return '#1a1a1a'; // Darker primary color
      case 'secondary':
        return '#333333'; // Darker secondary color
      default:
        return '#1a1a1a'; // Darker default color
    }
  }};
  color: #ffffff;
  border: none;
  border-radius: 0.25rem;
  cursor: pointer;
  transition: background-color 0.3s ease;

  &:hover {
    background-color: ${({ variant }) => {
      switch (variant) {
        case 'primary':
          return '#121212'; // Even darker primary color on hover
        case 'secondary':
          return '#2b2b2b'; // Even darker secondary color on hover
        default:
          return '#121212'; // Even darker default color on hover
      }
    }};
  }
`;

const Button: React.FC<ButtonProps> = ({ variant = 'primary', size = 'medium', ...props }) => {
  return <StyledButton variant={variant} size={size} {...props} />;
};

export default Button;