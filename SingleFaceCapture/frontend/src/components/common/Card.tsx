import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'glass' | 'glass-card' | 'solid' | 'subtle';
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  variant = 'glass',
  ...props
}) => {
  const variantStyles = {
    glass: 'glass-panel rounded-3xl p-6 text-slate-100 shadow-2xl',
    'glass-card': 'glass-card rounded-3xl p-6 text-slate-100',
    solid: 'bg-slate-900 border border-slate-800 rounded-3xl p-6 text-slate-100',
    subtle: 'bg-slate-900/60 border border-slate-700/40 rounded-2xl p-4 text-slate-200 backdrop-blur-md',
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
