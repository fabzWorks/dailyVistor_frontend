import { cn } from '../../../lib/classNames';
import './input.css';

// Parent props come from ProjectClockControl (src/global/components/ProjectClockControl/ProjectClockControl.jsx).
function Input({ className, type, ...props }) {
  return (
    // Props forwarded to <input> (HTML).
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
