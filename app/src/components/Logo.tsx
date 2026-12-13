import React from 'react';

interface LogoProps {
  size?: number;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const Logo: React.FC<LogoProps> = ({ 
  size = 80, 
  className = "",
  style = {}
}) => {
  return (
    <img
      src="/images/receitas/logo-sazonal-chef.webp"
      alt="Sazonal Chef Logo"
      width={size}
      height={size}
      decoding="async"
      fetchPriority="high"
      className={className}
      style={{
        objectFit: 'contain',
        filter: 'drop-shadow(0 10px 22px rgba(12, 48, 29, 0.18))',
        ...style
      }}
    />
  );
};

export default Logo;
