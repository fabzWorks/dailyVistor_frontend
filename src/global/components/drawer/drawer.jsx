'use client';

import { Drawer as DrawerPrimitive } from 'vaul';

import { cn } from '../../../lib/classNames';
import './drawer.css';

function Drawer({ ...props }) {
  return <DrawerPrimitive.Root data-slot="drawer" {...props} />;
}

function DrawerTrigger({ ...props }) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />;
}

function DrawerPortal({ ...props }) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />;
}

function DrawerClose({ ...props }) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />;
}

function DrawerOverlay({ className, ...props }) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        'drawer-drawer-overlay-overlay',
        className,
      )}
      {...props}
    />
  );
}

function DrawerContent({ className, children, ...props }) {
  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          'drawer-size-drawer-content-content',
          'drawer-drawer-content-content',
          'drawer-drawer-content-content-2',
          'drawer-drawer-content-content-3',
          'drawer-drawer-content-content-4',
          className,
        )}
        {...props}
      >
        <div className="drawer-panel" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
}

function DrawerHeader({ className, ...props }) {
  return <div data-slot="drawer-header" className={cn('drawer-drawer-header-panel', className)} {...props} />;
}

function DrawerFooter({ className, ...props }) {
  return <div data-slot="drawer-footer" className={cn('drawer-drawer-footer-panel', className)} {...props} />;
}

function DrawerTitle({ className, ...props }) {
  return <DrawerPrimitive.Title data-slot="drawer-title" className={cn('drawer-drawer-title-title', className)} {...props} />;
}

function DrawerDescription({ className, ...props }) {
  return (
    <DrawerPrimitive.Description data-slot="drawer-description" className={cn('drawer-drawer-description-description', className)} {...props} />
  );
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
};
