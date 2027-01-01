'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Calendar as CalendarIcon, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Initials } from '@/global/components';
import { formatAddress } from '@/lib/communityMappers';
import { time12 } from '@/lib/deliveryTime';
import { formatOosDates } from '../schedule/out-of-station/OutOfStation';
import { ResidentHomeDeliveries } from './ResidentHomeDeliveries';
import { RecommendVisitor } from './RecommendVisitor';
import { NewVisitorBanner } from './NewVisitorBanner';
import './ResidentHome.css';

// Parent props come from ResidentApp (src/app/resident/page.jsx).
export function ResidentHome({ sessionUser, profile, outOfStation, onOutOfStationChange, onCancelOutOfStation, onOpenOosCalendar, recommendationApplied = false, announcements, onSelectAdvertisedProvider, onDismissAnnouncement, ...deliveryProps }) {
  const [showRecommendation, setShowRecommendation] = useState(false);
  const displayName = (profile?.name ?? sessionUser?.name ?? '').trim();
  const displayAddress = formatAddress(profile);

  useEffect(() => {
    if (!recommendationApplied) setShowRecommendation(false);
  }, [recommendationApplied]);

  async function handleCancelOos() {
    try {
      if (onCancelOutOfStation) await onCancelOutOfStation();
      onOutOfStationChange({ active: false, selectedDates: [], serviceDecisions: [] });
      toast.success('Out of Station cancelled. Services resumed.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Cancel nahi ho saka');
    }
  }

  return (
    <div className="resident-home-panel">
      {/* Child props go to ResidentHomeHeader (ResidentHome.jsx). */}
      <ResidentHomeHeader displayName={displayName} displayAddress={displayAddress} />
      <NewVisitorBanner userId={sessionUser?.userId} notifications={announcements}
        onSelectProvider={onSelectAdvertisedProvider} onDismiss={onDismissAnnouncement} />
      {recommendationApplied && <button type="button" className="resident-home-recommend-button" onClick={() => setShowRecommendation(true)}>
        Recommend a visitor to a neighbour
      </button>}
      {recommendationApplied && showRecommendation && <RecommendVisitor
        residentId={sessionUser?.userId}
        neighbours={deliveryProps.neighbours ?? []}
        onClose={() => setShowRecommendation(false)}
      />}
      {/* Child props go to HomeOutOfStation (ResidentHome.jsx). */}
      <HomeOutOfStation
        outOfStation={outOfStation}
        onOpenOosCalendar={onOpenOosCalendar}
        onCancelOos={handleCancelOos}
      />
      {/* Child props go to ResidentHomeDeliveries (src/app/resident/home/ResidentHomeDeliveries.jsx). */}
      <ResidentHomeDeliveries
        {...deliveryProps}
        residentId={sessionUser?.userId}
        outOfStation={outOfStation}
      />
    </div>
  );
}

// Parent props come from ResidentHome (ResidentHome.jsx).
function ResidentHomeHeader({ displayName, displayAddress }) {
  return (
    <header className="resident-home-header">
      <h1>Hello{displayName ? `, ${displayName}` : ''} ☀️</h1>
      <p>{displayAddress || 'Address not added'}</p>
    </header>
  );
}

// Parent props come from ResidentHome (ResidentHome.jsx).
function HomeOutOfStation({ outOfStation, onOpenOosCalendar, onCancelOos }) {
  return (
    <>
      {outOfStation.active && (
        // Child props go to motion.div (motion/react).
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
                  {/* Child props go to Initials (src/global/components/common/common.jsx). */}
                  <Initials name={d.visitorName} className="home-out-of-station-size-initials" />
                  <div className="home-out-of-station-panel-3">
                    <p className="home-out-of-station-text-2">{d.serviceType}</p>
                    {d.action === 'late' ? (
                      <p className="home-out-of-station-text-3">
                        {d.date} · {time12(d.lateTime)} · {d.lateStatus === 'ACTIVE' ? 'Approved'
                          : d.lateStatus === 'DECLINED' ? 'Declined, unscheduled' : 'Awaiting provider approval'}
                      </p>
                    ) : d.action === 'alternate' && d.neighbourName ? (
                      <p className="home-out-of-station-text-3">
                        {/* Child props go to ArrowRight (lucide-react). */}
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
        </motion.div>
      )}

      {onOpenOosCalendar && (
        // Child props go to OutOfStationButton (ResidentHome.jsx).
        <OutOfStationButton active={outOfStation.active} description="Plan ahead — pause or redirect deliveries" onOpen={onOpenOosCalendar} />
      )}
    </>
  );
}

// Parent props come from HomeOutOfStation (ResidentHome.jsx).
function OutOfStationButton({ active, description, onOpen }) {
  return (
    <button
      onClick={onOpen}
      className="out-of-station-button-button"
    >
      <span className="out-of-station-button-label">
        {/* Child props go to Calendar (lucide-react). */}
        <CalendarIcon className="out-of-station-button-size-calendaricon" />
      </span>
      <div className="out-of-station-button-panel">
        <p className="out-of-station-button-text">{active ? 'Add more dates' : 'Out of Station'}</p>
        <p className="out-of-station-button-text-2">{description}</p>
      </div>
      {/* Child props go to ChevronRight (lucide-react). */}
      <ChevronRight className="out-of-station-button-size-chevronright" />
    </button>
  );
}
