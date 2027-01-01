import { useId } from 'react';

export function ResidentTaskCard({ title, description, applied, onToggle, disabled, buttonText, children }) {
  const detailsId = useId();

  return (
    <section className="specific-rating-task-card">
      <div className="resident-task-card-header">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <button
          type="button"
          className={applied ? 'specific-rating-task-applied' : undefined}
          aria-expanded={Boolean(applied)}
          aria-controls={detailsId}
          onClick={onToggle}
          disabled={disabled}
        >
          {buttonText}
        </button>
      </div>
      <div id={detailsId} className="resident-task-card-details" hidden={!applied}>
        {applied && children}
      </div>
    </section>
  );
}
