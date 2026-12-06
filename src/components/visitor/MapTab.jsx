'use client';

import React, { useEffect } from 'react';
import { MapPin, Clock } from 'lucide-react';

import { time12 } from '@/utils/deliveryTime';
import { NavigationView } from '@/components/map/NavigationView';
import { orderTodayDeliveries } from '@/utils/map/deliveryOrder';
import { formatDistance } from '@/utils/map/geo';
import { deliveryToTarget } from '@/utils/map/target';

/** The Map tab: live tracking for today's real deliveries (starts automatically when a stop is opened). */
export const VisitorMap = ({ deliveries, position, selectedId, onSelect, visitorName, onNear, onArrived }) => {
  const stops = orderTodayDeliveries(deliveries, position, new Date())
    .filter(({ phase }) => !['completed', 'declined', 'skipped', 'delayed'].includes(phase));
  const locating = selectedId == null && position === undefined;
  const selectedStop = selectedId == null
    ? (locating ? undefined : stops[0])
    : stops.find(({ delivery }) => delivery.subscriptionId === selectedId);
  const job = selectedStop?.delivery;
  const jobId = job?.subscriptionId;

  useEffect(() => {
    if (selectedId == null && jobId != null) onSelect(jobId);
  }, [jobId, onSelect, selectedId]);

  if (!stops.length) {
    return (
      <div className="flex h-full items-center justify-center p-10 text-center">
        <div>
          <MapPin className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 font-bold text-slate-700">No stops left today</p>
          <p className="mt-1 text-sm text-slate-400">Jab delivery ka time shuru hoga to Home se Navigate dabayen.</p>
        </div>
      </div>
    );
  }

  const target = job ? deliveryToTarget(job, visitorName) : null;
  const phase = selectedStop?.phase;

  return (
    <div className="flex h-full flex-col gap-5 p-6 lg:flex-row">
      <div className="flex-shrink-0 space-y-3 lg:w-72">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Route map</h1>
          <p className="text-sm text-slate-500">Tracking Navigate dabate hi shuru ho jati hai</p>
        </div>
        {stops.map(({ delivery: stop, distanceM }) => (
          <button
            key={stop.subscriptionId}
            onClick={() => onSelect(stop.subscriptionId)}
            className={`w-full rounded-2xl border p-4 text-left transition-all ${stop.subscriptionId === job?.subscriptionId ? 'border-blue-400 bg-blue-50 shadow-sm' : 'border-slate-100 bg-white hover:border-blue-200'}`}
          >
            <p className="flex items-center gap-1.5 text-xs font-bold text-blue-600">
              <Clock className="h-3.5 w-3.5" /> {time12(stop.visitTime)}
              {distanceM != null && <span className="ml-auto text-slate-500">{formatDistance(distanceM)} away</span>}
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">{stop.residentName}</p>
            <p className="mt-0.5 truncate text-xs text-slate-500">{stop.residentAddress || 'Address not added'}</p>
          </button>
        ))}
      </div>

      <div className="min-h-[560px] flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {phase === 'upcoming' ? (
          <div className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-500">
            Navigation opens during the delivery window and your working hours.
          </div>
        ) : target ? (
          <NavigationView
            key={`${job.subscriptionId}-${target.deliveryDate}-${target.destination.lat}-${target.destination.lng}`}
            target={{ ...target, note: job.residentNote }}
            onNear={(eta) => onNear(job, eta)}
            onArrived={() => onArrived(job)}
            arrivedDone={phase === 'arrived'}
          />
        ) : job ? (
          <div className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-500">
            {job.residentName} ka GPS location saved nahi hai, is liye map nahi khul sakta. Resident ko profile mein location save karni
            hogi.
          </div>
        ) : (
          <p className="flex h-full items-center justify-center p-8 text-sm text-slate-500">
            {locating ? 'Finding your location…' : 'Select a stop to open its route.'}
          </p>
        )}
      </div>
    </div>
  );
};
