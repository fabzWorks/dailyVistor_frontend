import { cn } from '../../../lib/classNames';
import './input.css';

function Input({ className, type, ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'input-input-field',
        'input-input-field-2',
        'input-input-field-3',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
