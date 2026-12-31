'use client';

import { projectNow } from '../../../lib/projectClock';
import { useEffect } from 'react';
import { MapPin, Clock } from 'lucide-react';

import { isDeliveryNavigationOpen, time12 } from '../../../lib/deliveryTime';
import { NavigationView } from './NavigationView';
import { orderTodayDeliveries } from '../../../lib/deliveryOrder';
import { formatDistance } from '../../../lib/geo';
import { deliveryToTarget } from '../../../lib/target';
import './VisitorMap.css';

// Parent props come from VisitorApp (src/app/visitor/page.jsx).
export const VisitorMap = ({ deliveries, position, selectedId, onSelect, visitorName, onNear, onArrived }) => {
  const now = projectNow();
  const stops = orderTodayDeliveries(deliveries, position, now)
    .filter(({ phase }) => !['completed', 'declined', 'skipped', 'delayed'].includes(phase));
  const locating = selectedId == null && position === undefined;
  let selectedStop;
  if (selectedId != null) {
    selectedStop = stops.find(({ delivery }) => delivery.subscriptionId === selectedId);
  } else if (!locating) {
    const availableStop = stops.find(({ delivery }) => isDeliveryNavigationOpen(delivery, now));
    selectedStop = availableStop ?? stops[0];
  }
  const job = selectedStop?.delivery;
  const jobId = job?.subscriptionId;

  useEffect(function selectFirstStop() {
    if (selectedId == null && jobId != null) onSelect(jobId);
  }, [jobId, onSelect, selectedId]);

  if (!stops.length) {
    return (
      <div className="visitor-map-row">
        <div>
          {/* Child props go to MapPin (lucide-react). */}
          <MapPin className="visitor-map-size-mappin" />
          <p className="visitor-map-no-stops-left-today-text">No stops left today</p>
          <p className="visitor-map-text">Jab delivery ka time shuru hoga to Home se Navigate dabayen.</p>
        </div>
      </div>
    );
  }

  const target = job ? deliveryToTarget(job, visitorName) : null;
  const phase = selectedStop?.phase;

  function renderRoute() {
    if (!job) {
      return (
        <p className="visitor-map-text-2">
          {locating ? 'Finding your location…' : 'Select a stop to open its route.'}
        </p>
      );
    }
    if (!isDeliveryNavigationOpen(job, now)) {
      return (
        <div className="visitor-map-row-2">
          Navigation opens during the delivery window and your working hours.
        </div>
      );
    }
    if (!target) {
      return (
        <div className="visitor-map-row-2">
          {job.residentName} ka GPS location saved nahi hai, is liye map nahi khul sakta. Resident ko profile mein location save karni
          hogi.
        </div>
      );
    }
    return (
      // Child props go to NavigationView (src/app/visitor/map/NavigationView.jsx).
      <NavigationView
        key={`${job.subscriptionId}-${target.deliveryDate}`}
        target={{ ...target, note: job.residentNote }}
        onNear={(eta) => onNear(job, eta)}
        onArrived={() => onArrived(job)}
        arrivedDone={phase === 'arrived'}
      />
    );
  }

  return (
    <div className="visitor-map-column">
      <div className="visitor-map-panel">
        <div>
          <h1 className="visitor-map-route-map-title">Route map</h1>
          <p className="visitor-map-text-3">Tracking Navigate dabate hi shuru ho jati hai</p>
        </div>
        <div className="visitor-map-stops" role="group" aria-label="Delivery stops">
          {stops.map(({ delivery: stop, distanceM }) => (
            <button
              key={stop.subscriptionId}
              type="button"
              onClick={() => onSelect(stop.subscriptionId)}
              aria-pressed={stop.subscriptionId === job?.subscriptionId}
              className={`visitor-map-button ${stop.subscriptionId === job?.subscriptionId ? 'visitor-map-button-2' : 'visitor-map-button-3'}`}
            >
              <p className="visitor-map-text-4">
                {/* Child props go to Clock (lucide-react). */}
                <Clock className="visitor-map-size-clock" /> {time12(stop.visitTime)}
                {distanceM != null && <span className="visitor-map-away-label">{formatDistance(distanceM)} away</span>}
              </p>
              <p className="visitor-map-text-5">{stop.residentName}</p>
              <p className="visitor-map-text-6">{stop.residentAddress || 'Address not added'}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="visitor-map-panel-2">
        {renderRoute()}
      </div>
    </div>
  );
};

