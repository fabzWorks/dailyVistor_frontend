import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import './OutOfStationSaved.css';

// Parent props come from VisitorSchedule (src/app/visitor/schedule/VisitorSchedule.jsx).
export function OutOfStationSaved({ outOfStation, selectedDate, onAddAlternate, onDone }) {
  const skipped = outOfStation.decisions.filter((d) => d.action === 'skip');
  const redirected = outOfStation.decisions.filter((d) => d.action === 'alternate');
  return (
    <div className="out-of-station-saved-column">
      {/* Child props go to motion.div (motion/react). */}
      <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="out-of-station-saved-panel">
        <div className="out-of-station-saved-row">
          {/* Child props go to CheckCircle2 (lucide-react). */}
          <CheckCircle2 className="out-of-station-saved-size-checkcircle2" />
        </div>
        <h2 className="out-of-station-saved-out-of-station-set-heading">Out of Station Set</h2>
        {selectedDate && (
          <p className="out-of-station-saved-text">
            {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        )}
        {skipped.length > 0 && (
          <div className="out-of-station-saved-panel-2">
            <p className="out-of-station-saved-paused-text">Paused</p>
            {skipped.map((d) => (
              <p key={d.decisionId ?? `${d.subscriptionId}:${d.date}`} className="out-of-station-saved-text-2">
                • {d.serviceType} — {d.residentName}
              </p>
            ))}
          </div>
        )}
        {redirected.length > 0 && (
          <div className="out-of-station-saved-panel-3">
            <p className="out-of-station-saved-coverage-requests-sent-text">Coverage requests sent</p>
            {redirected.map((d) => (
              <p key={d.decisionId ?? `${d.subscriptionId}:${d.date}`} className="out-of-station-saved-text-2">
                • {d.serviceType} → <span className="out-of-station-saved-label">{d.alternateName}</span>
              </p>
            ))}
          </div>
        )}
        <div className="out-of-station-saved-panel-4">
          {onAddAlternate && (
            <button
              onClick={onAddAlternate}
              className="out-of-station-saved-add-coworker-button"
            >
              {/* Child props go to ArrowRight (lucide-react). */}
              <ArrowRight className="out-of-station-saved-size-arrowright" />
              Add Coworker
            </button>
          )}
          <button
            onClick={onDone}
            className="out-of-station-saved-done-button"
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>
  );
}
