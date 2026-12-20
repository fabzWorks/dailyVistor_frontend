import { ChevronRight, X } from 'lucide-react';
import { motion } from 'motion/react';
import { createPortal } from 'react-dom';
import './NeighbourSelection.css';

export function NeighbourSelection({
  neighbourFlow, neighbours, serviceNeighbours, cancelNeighbourAllocation,
  selectNeighbour, setNeighbourFlow, submitNeighbourRequest,
}) {
  const subId = neighbourFlow.subId;
  const chosen = neighbours.find((nb) => nb.id === serviceNeighbours[subId]?.[0]);
  const initials = (name) =>
    name
      .split(' ')
      .map((word) => word[0])
      .slice(0, 2)
      .join('');

  return createPortal(
    <div className="neighbour-selection-row">
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="neighbour-selection-panel"
      >
        <div className="neighbour-selection-row-2">
          <div>
            <p className="neighbour-selection-text">
              {neighbourFlow.step === 'select' ? 'Choose a neighbour' : 'Confirm delivery'}
            </p>
            <p className="neighbour-selection-text-2">
              {neighbourFlow.step === 'select'
                ? 'Select who should receive this delivery'
                : `The full delivery will go to ${chosen?.name ?? 'your neighbour'}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => cancelNeighbourAllocation(subId)}
            className="neighbour-selection-button"
            aria-label="Close"
          >
            <X className="neighbour-selection-size-x" />
          </button>
        </div>

        <div className="neighbour-selection-panel-2">
          {neighbourFlow.step === 'select' &&
            (neighbours.length === 0 ? (
              <div className="neighbour-selection-panel-3">
                <p className="neighbour-selection-no-neighbours-added-yet-text">No neighbours added yet</p>
                <p className="neighbour-selection-text-3">
                  Add a trusted neighbour from your profile first.
                </p>
              </div>
            ) : (
              <div className="neighbour-selection-panel-4">
                {neighbours.map((nb) => (
                  <button
                    key={nb.id}
                    type="button"
                    onClick={() => selectNeighbour(subId, nb.id)}
                    className="neighbour-selection-button-2"
                  >
                    <span className="neighbour-selection-label">
                      {initials(nb.name)}
                    </span>
                    <span className="neighbour-selection-label-2">
                      <span className="neighbour-selection-label-3">{nb.name}</span>
                      <span className="neighbour-selection-label-4">
                        {nb.location} · {nb.address}
                      </span>
                    </span>
                    <ChevronRight className="neighbour-selection-size-chevronright" />
                  </button>
                ))}
              </div>
            ))}

          {neighbourFlow.step === 'confirm' && chosen && (
            <div className="neighbour-selection-panel-5">
              <div className="neighbour-selection-row-3">
                <span className="neighbour-selection-label-5">
                  {initials(chosen.name)}
                </span>
                <div className="neighbour-selection-panel-6">
                  <p className="neighbour-selection-text-4">{chosen.name}</p>
                  <p className="neighbour-selection-text-5">{chosen.address}</p>
                </div>
              </div>

              <p className="neighbour-selection-text-6">
                Your service provider will deliver everything to this neighbour on the selected days.
              </p>

              <div className="neighbour-selection-grid">
                <button
                  type="button"
                  onClick={() => setNeighbourFlow({ subId, step: 'select' })}
                  className="neighbour-selection-button-3"
                >
                  Change neighbour
                </button>
                <button
                  type="button"
                  onClick={() => submitNeighbourRequest(subId)}
                  className="neighbour-selection-button-4"
                >
                  Confirm neighbour
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}
