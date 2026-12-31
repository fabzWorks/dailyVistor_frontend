'use client';

import * as TabsPrimitive from '@radix-ui/react-tabs';

import { cn } from '../../../lib/classNames';
import './tabs.css';

// Parent props come from DeliveryActivity (src/global/components/DeliveryActivity/DeliveryActivity.jsx).
function Tabs({ className, ...props }) {
  // Child props go to Root (@radix-ui/react-tabs).
  return <TabsPrimitive.Root data-slot="tabs" className={cn('tabs-tabs-root', className)} {...props} />;
}

// Parent props come from DeliveryActivity (src/global/components/DeliveryActivity/DeliveryActivity.jsx).
function TabsList({ className, ...props }) {
  return (
    // Child props go to List (@radix-ui/react-tabs).
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn('tabs-size-tabs-list-list', className)}
      {...props}
    />
  );
}

// Parent props come from DeliveryActivity (src/global/components/DeliveryActivity/DeliveryActivity.jsx).
function TabsTrigger({ className, ...props }) {
  return (
    // Child props go to Trigger (@radix-ui/react-tabs).
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "tabs-size-tabs-trigger-trigger",
        className,
      )}
      {...props}
    />
  );
}

// Parent props come from DeliveryActivity (src/global/components/DeliveryActivity/DeliveryActivity.jsx).
function TabsContent({ className, ...props }) {
  // Child props go to Content (@radix-ui/react-tabs).
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn('tabs-tabs-content-content', className)} {...props} />;
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
