import { motion } from 'motion/react';
import { AlertTriangle, ArrowRight, Calendar as CalendarIcon, ChevronRight } from 'lucide-react';
import { Badge, Initials } from '@/global/components';
import { formatOosDates } from '../OutOfStationCalendar/OutOfStationCalendar';
import './OutOfStationButton.css';

export function OutOfStationButton({ active, description, onOpen }) {
  return (
    <button
      onClick={onOpen}
      className="out-of-station-button-button"
    >
      <span className="out-of-station-button-label">
        <CalendarIcon className="out-of-station-button-size-calendaricon" />
      </span>
      <div className="out-of-station-button-panel">
        <p className="out-of-station-button-text">{active ? 'Add more dates' : 'Out of Station'}</p>
        <p className="out-of-station-button-text-2">{description}</p>
      </div>
      <ChevronRight className="out-of-station-button-size-chevronright" />
    </button>
  );
}

export function ScheduleOutOfStation({ outOfStation, onOpen, onCancel }) {
  return (
    <>
      {outOfStation?.active && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="out-of-station-button-panel-2"
        >
          <div className="out-of-station-button-row">
            <div className="out-of-station-button-row-2">
              <span className="out-of-station-button-label-2" />
              <span className="out-of-station-button-out-of-station-active-label">Out of Station Active</span>
            </div>
            <button onClick={onCancel} className="out-of-station-button-cancel-button">
              Cancel
            </button>
          </div>
          <p className="out-of-station-button-text-3">{formatOosDates(outOfStation.selectedDates)}</p>

          {outOfStation.serviceDecisions.length === 0 ? (
            <div className="out-of-station-button-row-3">
              <AlertTriangle className="out-of-station-button-size-alerttriangle" />
              <p className="out-of-station-button-text-4">All services running normally — no actions set.</p>
            </div>
          ) : (
            <div className="out-of-station-button-panel-3">
              {outOfStation.serviceDecisions.map((d) => (
                <div key={d.subscriptionId + ':' + d.date} className="out-of-station-button-row-4">
                  <Initials name={d.visitorName} className="out-of-station-button-size-initials" />
                  <div className="out-of-station-button-panel-4">
                    <p className="out-of-station-button-text-5">{d.serviceType}</p>
                    {d.action === 'alternate' && d.neighbourName ? (
                      <p className="out-of-station-button-text-6">
                        <ArrowRight className="out-of-station-button-size-arrowright" />
                        {d.neighbourName}
                      </p>
                    ) : (
                      <p className="out-of-station-button-paused-text">Paused</p>
                    )}
                  </div>
                  <Badge
                    className={`out-of-station-button-badge ${
                      d.action === 'alternate' ? 'out-of-station-button-badge-alternate' : 'out-of-station-button-badge-not-alternate'
                    }`}
                  >
                    {d.action === 'alternate' ? (d.coverageStatus || 'Pending').toLowerCase() : 'Paused'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}
      <OutOfStationButton active={outOfStation?.active} description="Select days and manage your services" onOpen={onOpen} />
    </>
  );
}
