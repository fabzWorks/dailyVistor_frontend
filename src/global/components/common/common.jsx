import React from 'react';
import { clsx } from 'clsx';
import './common.css';

export function cn(...inputs) {
  return clsx(...inputs);
}

export function Initials({ name, className }) {
  const letters = (name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={cn('common-label', className)}
    >
      {letters || '?'}
    </span>
  );
}

export const Button = React.forwardRef(({ className, variant = 'primary', size = 'md', ...props }, ref) => {
  const variants = {
    primary: 'common-variants-primary',
    secondary: 'common-variants-secondary',
    outline: 'common-variants-outline',
    ghost: 'common-variants-ghost',
    danger: 'common-variants-danger',
  };

  const sizes = {
    sm: 'common-sizes-sm',
    md: 'common-sizes-md',
    lg: 'common-sizes-lg',
    icon: 'common-sizes-icon',
  };

  return (
    <button
      ref={ref}
      className={cn(
        'common-button',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
});

export const Card = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('common-panel', className)} {...props} />
));

export const Badge = React.forwardRef(({ className, variant = 'default', ...props }, ref) => {
  const variants = {
    default: 'common-variants-default',
    secondary: 'common-variants-secondary-2',
    destructive: 'common-variants-destructive',
    success: 'common-variants-success',
    outline: 'common-variants-outline-2',
  };

  return (
    <div
      ref={ref}
      className={cn(
        'common-panel-2',
        variants[variant],
        className,
      )}
      {...props}
    />
  );
});
