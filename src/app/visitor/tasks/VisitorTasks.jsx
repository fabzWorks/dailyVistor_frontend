'use client';

import { ArrowLeft } from 'lucide-react';

export function VisitorTasks({ onBack }) {
  return (
    <section className="visitor-app-panel" aria-labelledby="visitor-tasks-heading">
      <button
        type="button"
        onClick={onBack}
        className="dashboard-shell-button dashboard-shell-button-not-isactive"
      >
        <ArrowLeft aria-hidden="true" size={18} />
        Back to Home
      </button>
      <h1 id="visitor-tasks-heading" className="visitor-tasks-heading">Tasks</h1>
      <p>Abhi koi scenario available nahi hai.</p>
    </section>
  );
}
