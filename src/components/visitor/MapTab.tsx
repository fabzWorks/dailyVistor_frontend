'use client';

import React, { useMemo } from 'react';
import { MapPin, Clock } from 'lucide-react';
import type { DeliveryDto } from '../../lib/communityApi';
import { deliveryPhase, minutesOf, time12 } from '../../lib/deliveryTime';
import { NavigationView } from '../map/NavigationView';
import { deliveryToTarget } from '../map/target';

interface Props {
  deliveries: DeliveryDto[];
  selectedId: number | null;
  onSelect: (subscriptionId: number) => void;
  visitorName: string;
  onNear: (d: DeliveryDto, etaMinutes: number) => Promise<boolean>;
  onArrived: (d: DeliveryDto) => Promise<void>;
}

/** The Map tab: live tracking for today's real deliveries (starts automatically when a stop is opened). */
export const VisitorMap: React.FC<Props> = ({ deliveries, selectedId, onSelect, visitorName, onNear, onArrived }) => {
  const stops = useMemo(() => deliveries
    .filter(d => !['completed', 'declined', 'skipped'].includes(deliveryPhase(d)))
    .sort((a, b) => minutesOf(a.visitTime) - minutesOf(b.visitTime)), [deliveries]);
  const job = stops.find(d => d.subscriptionId === selectedId) ?? stops[0] ?? null;

  if (!job) {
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

  const target = deliveryToTarget(job, visitorName);
  const phase = deliveryPhase(job);

  return (
    <div className="flex h-full flex-col gap-5 p-6 lg:flex-row">
      <div className="flex-shrink-0 space-y-3 lg:w-72">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Route map</h1>
          <p className="text-sm text-slate-500">Tracking Navigate dabate hi shuru ho jati hai</p>
        </div>
        {stops.map(stop => (
          <button key={stop.subscriptionId} onClick={() => onSelect(stop.subscriptionId)}
            className={`w-full rounded-2xl border p-4 text-left transition-all ${stop.subscriptionId === job.subscriptionId ? 'border-blue-400 bg-blue-50 shadow-sm' : 'border-slate-100 bg-white hover:border-blue-200'}`}>
            <p className="flex items-center gap-1.5 text-xs font-bold text-blue-600"><Clock className="h-3.5 w-3.5" /> {time12(stop.visitTime)}</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{stop.residentName}</p>
            <p className="mt-0.5 truncate text-xs text-slate-500">{stop.residentAddress || 'Address not added'}</p>
          </button>
        ))}
      </div>

      <div className="min-h-[560px] flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {target ? (
          <NavigationView
            key={`${job.subscriptionId}-${target.destination.lat}-${target.destination.lng}`}
            target={{ ...target, note: job.residentNote }}
            onNear={eta => onNear(job, eta)}
            onArrived={() => onArrived(job)}
            arrivedDone={phase === 'arrived'}
          />
        ) : (
          <div className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-500">
            {job.residentName} ka GPS location saved nahi hai, is liye map nahi khul sakta. Resident ko profile mein location save karni hogi.
          </div>
        )}
      </div>
    </div>
  );
};
