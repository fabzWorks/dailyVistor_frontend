'use client';

import { Drawer as DrawerPrimitive } from 'vaul';

import { cn } from '../../../lib/classNames';
import './drawer.css';

// Parent props come from ResidentVisitorDrawer (src/app/resident/home/ResidentHomeDeliveries.jsx).
function Drawer({ ...props }) {
  // Child props go to Drawer.Root (vaul).
  return <DrawerPrimitive.Root data-slot="drawer" {...props} />;
}

function DrawerTrigger({ ...props }) {
  // Child props go to Drawer.Trigger (vaul).
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />;
}

// Parent props come from DrawerContent (drawer.jsx).
function DrawerPortal({ ...props }) {
  // Child props go to Drawer.Portal (vaul).
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />;
}

function DrawerClose({ ...props }) {
  // Child props go to Drawer.Close (vaul).
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />;
}

function DrawerOverlay({ className, ...props }) {
  return (
    // Child props go to Drawer.Overlay (vaul).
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

// Parent props come from ResidentVisitorDrawer (src/app/resident/home/ResidentHomeDeliveries.jsx).
function DrawerContent({ className, children, ...props }) {
  return (
    // Child props go to DrawerPortal (drawer.jsx).
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      {/* Child props go to Drawer.Content (vaul). */}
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

// Parent props come from ResidentVisitorDrawer (src/app/resident/home/ResidentHomeDeliveries.jsx).
function DrawerHeader({ className, ...props }) {
  // Props forwarded to <div> (HTML).
  return <div data-slot="drawer-header" className={cn('drawer-drawer-header-panel', className)} {...props} />;
}

// Parent props come from ResidentVisitorDrawer (src/app/resident/home/ResidentHomeDeliveries.jsx).
function DrawerFooter({ className, ...props }) {
  // Props forwarded to <div> (HTML).
  return <div data-slot="drawer-footer" className={cn('drawer-drawer-footer-panel', className)} {...props} />;
}

// Parent props come from ResidentVisitorDrawer (src/app/resident/home/ResidentHomeDeliveries.jsx).
function DrawerTitle({ className, ...props }) {
  // Child props go to Drawer.Title (vaul).
  return <DrawerPrimitive.Title data-slot="drawer-title" className={cn('drawer-drawer-title-title', className)} {...props} />;
}

// Parent props come from ResidentVisitorDrawer (src/app/resident/home/ResidentHomeDeliveries.jsx).
function DrawerDescription({ className, ...props }) {
  return (
    // Child props go to Drawer.Description (vaul).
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
