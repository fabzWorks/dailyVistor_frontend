import { Plus } from 'lucide-react';

export function AddCoworker({ onClick, label = 'Add Coworker', className = 'visitor-profile-add-coworker-button' }) {
  return (
    <button type="button" onClick={onClick} className={className}>
      <Plus className="visitor-profile-size-plus" />
      {label}
    </button>
  );
}
