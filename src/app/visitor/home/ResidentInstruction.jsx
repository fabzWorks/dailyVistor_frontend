import { StickyNote } from 'lucide-react';

export function ResidentInstruction({ note, className }) {
  if (!note) return null;
  return (
    <div className={`visitor-home-panel ${className}`}>
      <p className="visitor-home-instruction-from-resident-text">
        <StickyNote className="visitor-home-size-stickynote" /> Instruction from resident
      </p>
      <p className="visitor-home-text">{note}</p>
    </div>
  );
}
