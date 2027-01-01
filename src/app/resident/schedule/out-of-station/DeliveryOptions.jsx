import { motion } from 'motion/react';
import { Initials } from '@/global/components';
import './OutOfStation.css';

// Delivery options
// Parent props come from OutOfStationScreen (OutOfStation.jsx).
export function DeliveryOptions({
  datedServices, serviceActions, neighbours, serviceNeighbours, allocationConfirmed,
  onChooseAction, onEditNeighbour,
  lateTimes, onLateTime, onApplyLateTimeToDates,
}) {
  return (
    // Child props go to motion.div (motion/react).
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.08 }}
      className="out-of-station-delivery-options-panel"
    >
      <div className="out-of-station-delivery-options-panel-2">
        <p className="out-of-station-delivery-options-choose-what-happens-to-each-service-text">Choose what happens to each service</p>
        <p className="out-of-station-delivery-options-text">Choose how to receive each delivery on your selected dates.</p>
      </div>

      {datedServices.length === 0 && <p className="out-of-station-delivery-options-text-2">No services to manage on the selected dates.</p>}
      <div className="out-of-station-delivery-options-panel-3">
        {datedServices.map((sub) => {
          const action = serviceActions[sub.id];
          return (
            <div key={sub.id} className="out-of-station-delivery-options-panel-4">
              <div className="out-of-station-delivery-options-row">
                {/* Child props go to Initials (src/global/components/common/common.jsx). */}
                <Initials name={sub.visitorName} className="out-of-station-delivery-options-size-initials" />
                <div className="out-of-station-delivery-options-panel-5">
                  <p className="out-of-station-delivery-options-text-3">{sub.serviceType}</p>
                  <p className="out-of-station-delivery-options-text-4">{sub.visitorName} &middot; {sub.date} &middot; {sub.visitTime} &ndash; {sub.visitEndTime}</p>
                </div>
              </div>

              <div className="out-of-station-delivery-options-panel-6">
                <label className="out-of-station-delivery-options-delivery-option-label">Delivery option</label>
                <select
                  value={action ?? ''}
                  onChange={(event) => onChooseAction(sub.id, event.target.value)}
                  className={`out-of-station-delivery-options-select ${
                    action === 'self'
                      ? 'out-of-station-delivery-options-select-self'
                      : action === 'skip'
                        ? 'out-of-station-delivery-options-select-skip'
                        : action === 'alternate'
                          ? 'out-of-station-delivery-options-select-alternate'
                          : 'out-of-station-delivery-options-select-not-alternate'
                  }`}
                >
                  <option value="" disabled>
                    Choose an option
                  </option>
                  <option value="self">Self â€” keep at my address</option>
                  <option value="skip">Don&apos;t take â€” pause delivery</option>
                  <option value="alternate">Neighbour â€” redirect delivery</option>
                  <option value="late">Take this service late</option>
                </select>
              </div>

              {action === 'self' && (
                <p className="out-of-station-delivery-options-text-5">
                  Keep the service at your own address.
                </p>
              )}
              {action === 'skip' && (
                <p className="out-of-station-delivery-options-text-6">
                  Do not deliver this service on the selected days.
                </p>
              )}

              {action === 'late' && (
                <div className="out-of-station-delivery-options-panel-6">
                  <label className="out-of-station-delivery-options-delivery-option-label" htmlFor={`late-time-${sub.id}`}>New delivery time</label>
                  <input id={`late-time-${sub.id}`} type="time" required value={lateTimes[sub.id] ?? ''}
                    className="out-of-station-delivery-options-select"
                    onChange={(event) => onLateTime(sub.id, event.target.value)} />
                  <p className="out-of-station-delivery-options-text">Your provider needs to approve this time.</p>
                  {lateTimes[sub.id] && datedServices.some((item) => item.subscriptionId === sub.subscriptionId && item.id !== sub.id) && (
                    <button type="button" className="out-of-station-delivery-options-button" onClick={() => onApplyLateTimeToDates(sub)}>
                      Use this time on all selected days for this service
                    </button>
                  )}
                </div>
              )}

              {action === 'alternate' && allocationConfirmed[sub.id] && (
                <button
                  type="button"
                  onClick={() => onEditNeighbour(sub.id)}
                  className="out-of-station-delivery-options-button"
                >
                  <span>
                    <span className="out-of-station-delivery-options-neighbour-selected-label">Neighbour selected</span>
                    <span className="out-of-station-delivery-options-label">
                      {neighbours.find((nb) => nb.id === serviceNeighbours[sub.id]?.[0])?.name}
                    </span>
                  </span>
                  <span className="out-of-station-delivery-options-edit-label">Edit</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}


