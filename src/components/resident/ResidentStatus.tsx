'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, CircleDashed, Navigation, MapPinCheck, XCircle, PauseCircle, Loader2, Package } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Initials } from '../ui/common';
import type { DeliveryDto } from '../../lib/communityApi';
import { PHASE_LABEL, deliveryPhase, minutesOf, time12 } from '../../lib/deliveryTime';
import type { DeliveryPhase } from '../../lib/deliveryTime';

interface ResidentStatusProps {
  /** today's deliveries of this resident, straight from the database */
  deliveries?: DeliveryDto[];
  /** resident confirms (OK) or declines a delivery whose visitor has arrived */
  onDeliveryAction?: (subscriptionId: number, status: 'COMPLETED' | 'DECLINED') => Promise<void> | void;
}

// The Activity tab only manages delivery status: Pending -> On the way -> Arrived -> Completed.
type Filter = 'all' | 'pending' | 'progress' | 'completed';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'progress', label: 'Updated' },
  { id: 'completed', label: 'Completed' },
];

const isPending = (p: DeliveryPhase) => p === 'upcoming' || p === 'started';
const isProgress = (p: DeliveryPhase) => p === 'on_the_way' || p === 'arrived';
const isClosed = (p: DeliveryPhase) => p === 'completed' || p === 'declined' || p === 'skipped';

const BADGE: Record<DeliveryPhase, string> = {
  upcoming: 'bg-slate-100 text-slate-600',
  started: 'bg-amber-100 text-amber-700',
  on_the_way: 'bg-blue-100 text-blue-700',
  arrived: 'bg-orange-100 text-orange-700',
  completed: 'bg-emerald-100 text-emerald-700',
  declined: 'bg-red-100 text-red-700',
  skipped: 'bg-slate-100 text-slate-600',
};

const ICON_BG: Record<DeliveryPhase, string> = {
  upcoming: 'bg-slate-100 text-slate-500',
  started: 'bg-amber-100 text-amber-600',
  on_the_way: 'bg-blue-100 text-blue-600',
  arrived: 'bg-orange-100 text-orange-600',
  completed: 'bg-emerald-100 text-emerald-600',
  declined: 'bg-red-100 text-red-600',
  skipped: 'bg-slate-100 text-slate-500',
};

const PhaseIcon: React.FC<{ phase: DeliveryPhase; className?: string }> = ({ phase, className }) => {
  switch (phase) {
    case 'completed': return <CheckCircle2 className={className} />;
    case 'declined': return <XCircle className={className} />;
    case 'skipped': return <PauseCircle className={className} />;
    case 'arrived': return <MapPinCheck className={className} />;
    case 'on_the_way': return <Navigation className={className} />;
    case 'started': return <Clock className={className} />;
    default: return <CircleDashed className={className} />;
  }
};

export const ResidentStatus: React.FC<ResidentStatusProps> = ({ deliveries = [], onDeliveryAction }) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState<number | null>(null);
  const [, setTick] = useState(0);

  // "time started" depends on the clock, so re-check every 30 seconds
  useEffect(() => {
    const t = window.setInterval(() => setTick(v => v + 1), 30000);
    return () => window.clearInterval(t);
  }, []);

  const rows = useMemo(
    () => [...deliveries].sort((a, b) => minutesOf(a.visitTime) - minutesOf(b.visitTime)),
    [deliveries]
  );

  const counts = {
    pending: rows.filter(d => isPending(deliveryPhase(d))).length,
    progress: rows.filter(d => isProgress(deliveryPhase(d))).length,
    completed: rows.filter(d => deliveryPhase(d) === 'completed').length,
  };

  const visible = rows.filter(d => {
    const p = deliveryPhase(d);
    if (filter === 'pending') return isPending(p);
    if (filter === 'progress') return isProgress(p);
    if (filter === 'completed') return isClosed(p);
    return true;
  });

  const act = async (id: number, status: 'COMPLETED' | 'DECLINED') => {
    if (!onDeliveryAction) return;
    setBusy(id);
    try {
      await onDeliveryAction(id, status);
      toast.success(status === 'COMPLETED' ? 'Delivery completed' : 'Delivery declined');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Status update nahi hua');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="bg-slate-50 pb-24">
      <div className="bg-gradient-to-br from-blue-600 to-indigo-700 px-5 pb-5 pt-10">
        <h1 className="mb-0.5 text-xl font-bold text-white">Delivery Status</h1>
        <p className="text-xs text-blue-100">
          Today, {new Date().toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>

      <div className="space-y-4 px-4 pt-4">
        {/* summary */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Pending', count: counts.pending, color: 'text-amber-700', bg: 'bg-amber-50' },
            { label: 'Updated', count: counts.progress, color: 'text-blue-700', bg: 'bg-blue-50' },
            { label: 'Completed', count: counts.completed, color: 'text-emerald-700', bg: 'bg-emerald-50' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-xl p-3 text-center`}>
              <p className={`text-xl font-bold ${s.color}`}>{s.count}</p>
              <p className={`text-xs font-medium ${s.color}`}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* filter */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map(f => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`flex-shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                filter === f.id ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* deliveries */}
        {visible.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-8 text-center">
            <Package className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              {rows.length === 0 ? 'Aaj koi delivery scheduled nahi hai' : 'Is status mein koi delivery nahi'}
            </p>
            <p className="mt-1 text-xs text-slate-400">Delivery ka status yahan live update hota rahega.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {visible.map((d, i) => {
              const phase = deliveryPhase(d);
              return (
                <motion.article
                  key={`${d.subscriptionId}-${d.attendanceDate}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${ICON_BG[phase]}`}>
                      <PhaseIcon phase={phase} className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900">{d.serviceName || 'Service'}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Initials name={d.providerName} className="h-4 w-4 rounded-full text-[8px]" />
                        <span className="truncate">{d.providerName || 'Service provider'}</span>
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="h-3 w-3 text-slate-400" /> {time12(d.visitTime)} – {time12(d.visitEndTime)}
                      </p>
                    </div>
                    <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${BADGE[phase]}`}>
                      {PHASE_LABEL[phase]}
                    </span>
                  </div>

                  {phase === 'arrived' && onDeliveryAction && (
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <button
                        disabled={busy === d.subscriptionId}
                        onClick={() => act(d.subscriptionId, 'DECLINED')}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white py-2.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-60"
                      >
                        <XCircle className="h-4 w-4" /> Decline
                      </button>
                      <button
                        disabled={busy === d.subscriptionId}
                        onClick={() => act(d.subscriptionId, 'COMPLETED')}
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-green-600 py-2.5 text-xs font-bold text-white hover:bg-green-700 disabled:opacity-60"
                      >
                        {busy === d.subscriptionId ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} OK - received
                      </button>
                    </div>
                  )}
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};