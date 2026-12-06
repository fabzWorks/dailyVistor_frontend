'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, MapPin, Navigation, StickyNote, Loader2, Hourglass } from 'lucide-react';
import { toast } from 'sonner';

import { PHASE_LABEL, deliveryPhase, isDeliveryNavigationOpen, minutesOf, time12 } from '@/utils/deliveryTime';

const BADGE = {
  upcoming: 'bg-slate-100 text-slate-600',
  delayed: 'bg-red-100 text-red-700',
  started: 'bg-green-100 text-green-700 animate-pulse',
  on_the_way: 'bg-blue-100 text-blue-700',
  arrived: 'bg-orange-100 text-orange-700',
  completed: 'bg-emerald-100 text-emerald-700',
  declined: 'bg-red-100 text-red-700',
  skipped: 'bg-red-100 text-red-700',
};

/** Today's deliveries: when the service time starts the card turns into "Navigate". */
export const LiveDeliveries = ({ deliveries, onNavigate, onArrived }) => {
  const [, setTick] = useState(0);
  const [busy, setBusy] = useState(null);
  // re-evaluate "has the service time started?" every 20 seconds
  useEffect(() => {
    const t = window.setInterval(() => setTick((v) => v + 1), 20000);
    return () => window.clearInterval(t);
  }, []);

  const rows = [...deliveries].sort((a, b) => minutesOf(a.visitTime) - minutesOf(b.visitTime));
  const run = async (id, fn) => {
    setBusy(id);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action fail ho gaya');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">Today&apos;s deliveries</h2>
        <span className="text-xs text-slate-500">
          {rows.filter((r) => deliveryPhase(r) === 'completed').length}/{rows.length} done
        </span>
      </div>

      {rows.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <Hourglass className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-slate-600">Aaj koi delivery scheduled nahi hai</p>
          <p className="mt-1 text-xs text-slate-400">Jab resident ki request accept hogi aur uska din aayega to yahan nazar aayegi.</p>
        </div>
      )}

      {rows.map((d) => {
        const phase = deliveryPhase(d);
        const canMove = ['started', 'on_the_way'].includes(phase);
        return (
          <article
            key={`${d.subscriptionId}-${d.attendanceDate}`}
            className={`rounded-2xl border bg-white p-4 shadow-sm ${phase === 'started' ? 'border-green-400' : phase === 'arrived' ? 'border-orange-300' : 'border-slate-100'}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">{d.residentName || 'Resident'}</p>
                <p className="text-xs text-slate-500">{d.serviceName}</p>
              </div>
              <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${BADGE[phase]}`}>{PHASE_LABEL[phase]}</span>
            </div>

            <div className="mt-3 space-y-1.5 text-xs text-slate-600">
              <p className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {time12(d.visitTime)} – {time12(d.visitEndTime)}
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
                <span>{d.residentAddress || 'Address not added'}</span>
              </p>
            </div>

            {d.residentNote && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                  <StickyNote className="h-3.5 w-3.5" /> Instruction from resident
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-amber-900">{d.residentNote}</p>
              </div>
            )}

            <div className="mt-4">
              {phase === 'upcoming' && (
                <p className="rounded-xl bg-slate-50 py-2.5 text-center text-xs font-semibold text-slate-500">
                  Navigate {time12(d.visitTime)} par available hoga
                </p>
              )}
              {canMove && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={busy === d.subscriptionId || !isDeliveryNavigationOpen(d)}
                    onClick={() => run(d.subscriptionId, () => onNavigate(d))}
                    className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {busy === d.subscriptionId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />} Navigate
                  </button>
                  <button
                    disabled={busy === d.subscriptionId}
                    onClick={() => run(d.subscriptionId, () => onArrived(d))}
                    className="flex items-center justify-center gap-2 rounded-xl bg-green-600 py-2.5 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" /> I am Arrived
                  </button>
                </div>
              )}
              {phase === 'arrived' && (
                <p className="flex items-center justify-center gap-2 rounded-xl bg-orange-50 py-2.5 text-xs font-semibold text-orange-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Resident ke OK ka intezar hai…
                </p>
              )}
              {phase === 'completed' && (
                <p className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 py-2.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Resident ne confirm kar diya - delivery complete
                </p>
              )}
              {phase === 'declined' && (
                <p className="rounded-xl bg-red-50 py-2.5 text-center text-xs font-semibold text-red-700">
                  Resident ne delivery decline ki
                </p>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
};
