import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';

import { cn } from '../../../lib/classNames';
import './button.css';

const buttonVariants = cva(
  "button-buttonvariants",
  {
    variants: {
      variant: {
        default: 'button-buttonvariants-default',
        destructive:
          'button-buttonvariants-destructive',
        outline:
          'button-buttonvariants-outline',
        secondary: 'button-buttonvariants-secondary',
        ghost: 'button-buttonvariants-ghost',
        link: 'button-buttonvariants-link',
      },
      size: {
        default: 'button-buttonvariants-default-2',
        sm: 'button-buttonvariants-sm',
        lg: 'button-buttonvariants-lg',
        icon: 'button-buttonvariants-icon',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button';

  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
