import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'glass' | 'solid' | 'subtle';
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  variant = 'glass',
  ...props
}) => {
  const variantStyles = {
    glass: 'glass-panel rounded-3xl p-6 text-white shadow-2xl',
    solid: 'bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-white',
    subtle: 'bg-zinc-900/40 border border-white/5 rounded-2xl p-4 text-zinc-200 backdrop-blur-md',
  };

  return (
    <div
      className={twMerge(clsx(variantStyles[variant], className))}
      {...props}
    >
      {children}
    </div>
  );
};
