import { motion } from 'motion/react';
import { formatOosDates } from '../OutOfStationCalendar/OutOfStationCalendar';
import { Initials } from '@/global/components';
import { ArrowRight } from 'lucide-react';
import { OutOfStationButton } from '../OutOfStationButton/OutOfStationButton';
import './HomeOutOfStation.css';

export function HomeOutOfStation({ outOfStation, onOpenOosCalendar, onCancelOos }) {
  return (
    <>
      {outOfStation.active && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="home-out-of-station-panel"
        >
          <div className="home-out-of-station-row">
            <div className="home-out-of-station-row-2">
              <span className="home-out-of-station-label" />
              <span className="home-out-of-station-out-of-station-label">Out of Station</span>
            </div>
            <button onClick={onCancelOos} className="home-out-of-station-cancel-button">
              Cancel
            </button>
          </div>
          <p className="home-out-of-station-text">{formatOosDates(outOfStation.selectedDates, '')}</p>

          {outOfStation.serviceDecisions.length === 0 ? (
            <p className="home-out-of-station-all-services-running-normally-text">All services running normally.</p>
          ) : (
            <div className="home-out-of-station-panel-2">
              {outOfStation.serviceDecisions.map((d) => (
                <div key={d.subscriptionId + ':' + d.date} className="home-out-of-station-row-3">
                  <Initials name={d.visitorName} className="home-out-of-station-size-initials" />
                  <div className="home-out-of-station-panel-3">
                    <p className="home-out-of-station-text-2">{d.serviceType}</p>
                    {d.action === 'alternate' && d.neighbourName ? (
                      <p className="home-out-of-station-text-3">
                        <ArrowRight className="home-out-of-station-size-arrowright" />
                        {d.neighbourName}
                      </p>
                    ) : (
                      <p className="home-out-of-station-paused-text">Paused</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="home-out-of-station-manage-in-the-schedule-tab-text">Manage in the Schedule tab.</p>
        </motion.div>
      )}

      {onOpenOosCalendar && (
        <OutOfStationButton active={outOfStation.active} description="Plan ahead — pause or redirect deliveries" onOpen={onOpenOosCalendar} />
      )}
    </>
  );
}
