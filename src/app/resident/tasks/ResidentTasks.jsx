'use client';

import { ArrowLeft } from 'lucide-react';
import { SpecificRatingTask } from './SpecificRating';

export function ResidentTasks({ specificRatingApplied, onApplySpecificRating, onBack }) {
  return (
    <section className="resident-app-panel" aria-labelledby="resident-tasks-heading">
      <button type="button" onClick={onBack} className="dashboard-shell-button dashboard-shell-button-not-isactive">
        <ArrowLeft size={18} aria-hidden="true" /> Back to Home
      </button>
      <h1 id="resident-tasks-heading" className="resident-tasks-heading">Tasks</h1>
      <SpecificRatingTask applied={specificRatingApplied} onApply={onApplySpecificRating} />
    </section>
  );
}
