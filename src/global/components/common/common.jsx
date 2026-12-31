import React from 'react';
import { clsx } from 'clsx';
import './common.css';

export function cn(...inputs) {
  return clsx(...inputs);
}

// Parent props come from HomeOutOfStation (src/app/resident/home/ResidentHome.jsx), ResidentDeliveryCard, ResidentVisitorDrawer, ServiceDetailScreen (src/app/resident/home/ResidentDeliveryCards.jsx), BookingSummary (src/app/resident/request-service/RequestSummary.jsx), ProviderPicker (src/app/resident/request-service/ProviderList.jsx), ServiceSelection, Confirmation (src/app/resident/schedule/out-of-station/OutOfStation.jsx).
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

// Parent props come from DayDeliveries, ResidentVisitorDrawer (src/app/resident/home/ResidentDeliveryCards.jsx), BookingSummary (src/app/resident/request-service/RequestSummary.jsx), RequestDetails, RequestSent (src/app/resident/request-service/RequestService.jsx), ProviderPicker (src/app/resident/request-service/ProviderList.jsx), Confirmation, ConfirmChanges (src/app/resident/schedule/out-of-station/OutOfStation.jsx).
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
    // Props forwarded to <button> (HTML).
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

// Parent props come from ProviderPicker (src/app/resident/request-service/ProviderList.jsx).
export const Card = React.forwardRef(({ className, ...props }, ref) => (
  // Props forwarded to <div> (HTML).
  <div ref={ref} className={cn('common-panel', className)} {...props} />
));

// Parent props come from DayDeliveries, ResidentDeliveryCard (src/app/resident/home/ResidentDeliveryCards.jsx), Confirmation (src/app/resident/schedule/out-of-station/OutOfStation.jsx).
export const Badge = React.forwardRef(({ className, variant = 'default', ...props }, ref) => {
  const variants = {
    default: 'common-variants-default',
    secondary: 'common-variants-secondary-2',
    destructive: 'common-variants-destructive',
    success: 'common-variants-success',
    outline: 'common-variants-outline-2',
  };

  return (
    // Props forwarded to <div> (HTML).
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

