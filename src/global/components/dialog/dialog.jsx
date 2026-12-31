'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { XIcon } from 'lucide-react';

import { cn } from '../../../lib/classNames';
import './dialog.css';

// Parent props come from ProjectClockControl (src/global/components/ProjectClockControl/ProjectClockControl.jsx).
function Dialog({ ...props }) {
  // Child props go to Root (@radix-ui/react-dialog).
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

// Parent props come from ProjectClockControl (src/global/components/ProjectClockControl/ProjectClockControl.jsx).
function DialogTrigger({ ...props }) {
  // Child props go to Trigger (@radix-ui/react-dialog).
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

// Parent props come from DialogContent (dialog.jsx).
function DialogPortal({ ...props }) {
  // Child props go to Portal (@radix-ui/react-dialog).
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }) {
  // Child props go to Close (@radix-ui/react-dialog).
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({ className, ...props }) {
  return (
    // Child props go to Overlay (@radix-ui/react-dialog).
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'dialog-dialog-overlay-overlay',
        className,
      )}
      {...props}
    />
  );
}

// Parent props come from ProjectClockControl (src/global/components/ProjectClockControl/ProjectClockControl.jsx).
function DialogContent({ className, children, ...props }) {
  return (
    // Child props go to DialogPortal (dialog.jsx).
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      {/* Child props go to Content (@radix-ui/react-dialog). */}
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          'dialog-size-dialog-content-content',
          className,
        )}
        {...props}
      >
        {children}
        {/* Child props go to Close (@radix-ui/react-dialog). */}
        <DialogPrimitive.Close className="dialog-close">
          <XIcon />
          <span className="dialog-close-label">Close</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

// Parent props come from ProjectClockControl (src/global/components/ProjectClockControl/ProjectClockControl.jsx).
function DialogHeader({ className, ...props }) {
  // Props forwarded to <div> (HTML).
  return <div data-slot="dialog-header" className={cn('dialog-dialog-header-panel', className)} {...props} />;
}

// Parent props come from ProjectClockControl (src/global/components/ProjectClockControl/ProjectClockControl.jsx).
function DialogFooter({ className, ...props }) {
  // Props forwarded to <div> (HTML).
  return <div data-slot="dialog-footer" className={cn('dialog-dialog-footer-panel', className)} {...props} />;
}

// Parent props come from ProjectClockControl (src/global/components/ProjectClockControl/ProjectClockControl.jsx).
function DialogTitle({ className, ...props }) {
  // Child props go to Title (@radix-ui/react-dialog).
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn('dialog-dialog-title-title', className)} {...props} />;
}

// Parent props come from ProjectClockControl (src/global/components/ProjectClockControl/ProjectClockControl.jsx).
function DialogDescription({ className, ...props }) {
  return (
    // Child props go to Description (@radix-ui/react-dialog).
    <DialogPrimitive.Description data-slot="dialog-description" className={cn('dialog-dialog-description-description', className)} {...props} />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
