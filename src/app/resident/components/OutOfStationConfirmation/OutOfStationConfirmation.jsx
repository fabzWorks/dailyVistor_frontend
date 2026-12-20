import { motion } from 'motion/react';
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Badge, Button, Initials } from '@/global/components';
import { formatOosDates } from '../OutOfStationCalendar/OutOfStationCalendar';
import './OutOfStationConfirmation.css';

export function Confirmation({
  datedServices, serviceActions, oosPickedDates, serviceNeighbours, neighbours, onAddAlternate, handleDone,
}) {
  const selfList = datedServices.filter((s) => serviceActions[s.id] === 'self');
  const skipList = datedServices.filter((s) => serviceActions[s.id] === 'skip');
  const altList = datedServices.filter((s) => serviceActions[s.id] === 'alternate');

  return (
    <div className="out-of-station-confirmation-column">
      <div className="out-of-station-confirmation-row">
        <div className="out-of-station-confirmation-row-2">
          <CheckCircle2 className="out-of-station-confirmation-size-checkcircle2" />
        </div>
        <h1 className="out-of-station-confirmation-out-of-station-set-title">Out of Station Set</h1>
      </div>

      <div className="out-of-station-confirmation-panel">
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="out-of-station-confirmation-column-2"
        >
          <div className="out-of-station-confirmation-row-3">
            <CheckCircle2 className="out-of-station-confirmation-size-checkcircle2-2" />
          </div>
          <h2 className="out-of-station-confirmation-all-done-heading">All Done!</h2>
          <p className="out-of-station-confirmation-text">Your out of station settings have been saved.</p>
        </motion.div>

        <div className="out-of-station-confirmation-panel-2">
          <p className="out-of-station-confirmation-out-of-station-days-text">Out of Station Days</p>
          <p className="out-of-station-confirmation-text-2">{formatOosDates(oosPickedDates)}</p>
        </div>

        {selfList.length > 0 && (
          <div className="out-of-station-confirmation-panel-3">
            <div className="out-of-station-confirmation-panel-4">
              <p className="out-of-station-confirmation-keep-at-my-address-text">Keep at my address</p>
            </div>
            <div className="out-of-station-confirmation-panel-5">
              {selfList.map((s) => (
                <div key={s.id} className="out-of-station-confirmation-row-4">
                  <Initials name={s.visitorName} className="out-of-station-confirmation-size-initials" />
                  <div>
                    <p className="out-of-station-confirmation-text-3">{s.serviceType}</p>
                    <p className="out-of-station-confirmation-text-4">{s.visitorName}</p>
                  </div>
                  <Badge className="out-of-station-confirmation-self-badge">Self</Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {skipList.length > 0 && (
          <div className="out-of-station-confirmation-panel-3">
            <div className="out-of-station-confirmation-panel-6">
              <p className="out-of-station-confirmation-paused-services-text">Paused Services</p>
            </div>
            <div className="out-of-station-confirmation-panel-5">
              {skipList.map((s) => (
                <div key={s.id} className="out-of-station-confirmation-row-4">
                  <Initials name={s.visitorName} className="out-of-station-confirmation-size-initials" />
                  <div>
                    <p className="out-of-station-confirmation-text-3">{s.serviceType}</p>
                    <p className="out-of-station-confirmation-text-4">{s.visitorName}</p>
                  </div>
                  <Badge className="out-of-station-confirmation-paused-badge">Paused</Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {altList.length > 0 && (
          <div className="out-of-station-confirmation-panel-3">
            <div className="out-of-station-confirmation-panel-6">
              <p className="out-of-station-confirmation-paused-services-text">Neighbour requests sent</p>
            </div>
            <div className="out-of-station-confirmation-panel-5">
              {altList.map((s) => {
                const selectedIds = serviceNeighbours[s.id] ?? [];
                return (
                  <div key={s.id} className="out-of-station-confirmation-panel-7">
                    <div className="out-of-station-confirmation-row-5">
                      <Initials name={s.visitorName} className="out-of-station-confirmation-size-initials" />
                      <div className="out-of-station-confirmation-panel-8">
                        <p className="out-of-station-confirmation-text-3">{s.serviceType}</p>
                        <p className="out-of-station-confirmation-text-4">{s.visitorName}</p>
                      </div>
                      <Badge className="out-of-station-confirmation-neighbour-badge">Neighbour</Badge>
                    </div>
                    <div className="out-of-station-confirmation-panel-9">
                      {selectedIds.map((id) => {
                        const nb = neighbours.find((item) => item.id === id);
                        if (!nb) return null;
                        return (
                          <div key={id} className="out-of-station-confirmation-panel-10">
                            <p className="out-of-station-confirmation-text-5">{nb.name}</p>
                            <p className="out-of-station-confirmation-text-6">{nb.address}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {selfList.length === 0 && skipList.length === 0 && altList.length === 0 && (
          <div className="out-of-station-confirmation-row-6">
            <AlertTriangle className="out-of-station-confirmation-size-alerttriangle" />
            <p className="out-of-station-confirmation-text-7">
              No services were skipped or redirected to a neighbour — all services will run as normal.
            </p>
          </div>
        )}
      </div>

      <div className="out-of-station-confirmation-panel-11">
        {onAddAlternate && (
          <Button
            onClick={onAddAlternate}
            className="out-of-station-confirmation-size-add-neighbour-button"
          >
            <ArrowRight className="out-of-station-confirmation-size-arrowright" />
            Add Neighbour
          </Button>
        )}
        <Button onClick={handleDone} className="out-of-station-confirmation-size-done-button">
          Done
        </Button>
      </div>
    </div>
  );
}

export function ConfirmChanges({ datedServices, serviceActions, onSubmit }) {
  const anyActionSet = datedServices.some((service) => serviceActions[service.id]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="out-of-station-confirmation-panel-11"
    >
      {anyActionSet && (
        <p className="out-of-station-confirmation-self-skipped-with-neighbour-text">
          {datedServices.filter((s) => serviceActions[s.id] === 'self').length} self ·{' '}
          {datedServices.filter((s) => serviceActions[s.id] === 'skip').length} skipped · {datedServices.filter((s) => serviceActions[s.id] === 'alternate').length} with neighbour
        </p>
      )}
      <Button onClick={onSubmit} className="out-of-station-confirmation-size-submit-button">
        Submit
      </Button>
    </motion.div>
  );
}
