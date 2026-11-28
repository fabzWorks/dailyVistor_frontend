'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, X, CheckCircle2, MapPin, Clock, Package, Navigation, Loader2, CalendarDays, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import type { VisitorOosState } from './ScheduleTab';
import type { VisitorShift } from '../../data/mock';
import { useAppState } from '../providers/AppState';
import { getProviderDeliveries, type DeliveryDto } from '../../lib/communityApi';
import { parseGroups } from '../../lib/communityMappers';
import { deliveryPhase, minutesOf, time12 } from '../../lib/deliveryTime';
import { haversineM } from '../map/geo';

interface VisitorHomeProps {
  shifts: VisitorShift[];
  onOpenNotifications: () => void;
  onLogout: () => void;
  outOfStation: VisitorOosState;
  onCancelOos: () => void;
  notifCount?: number;
  onGoToSchedule?: () => void;
  /** the service he really provides (from the database) */
  serviceName?: string;
  /** id of this service provider (needed to load the other days of the week) */
  providerId?: number | null;
  /** today's real deliveries (database) + what the buttons do */
  deliveries: DeliveryDto[];
  onNavigate: (d: DeliveryDto) => Promise<void> | void;
  onArrived: (d: DeliveryDto) => Promise<void>;
}

type Row = DeliveryDto & { productDetails?: string; groupsJson?: unknown };

const DAY_CHIPS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JS_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const VisitorHome: React.FC<VisitorHomeProps> = ({
  onCancelOos, outOfStation, onGoToSchedule, serviceName, providerId, deliveries, onNavigate, onArrived,
}) => {
  const { sessionUser } = useAppState();

  // ---------- this week (Monday to Sunday) ----------
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monday = new Date(todayStart);
  monday.setDate(todayStart.getDate() - ((todayStart.getDay() + 6) % 7));
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
  const [selectedIndex, setSelectedIndex] = useState((todayStart.getDay() + 6) % 7);
  const selectedDate = weekDays[selectedIndex];
  const selectedKey = dateKey(selectedDate);
  const selectedDay = JS_DAYS[selectedDate.getDay()];
  const isToday = selectedDate.getTime() === todayStart.getTime();
  const isPast = selectedDate.getTime() < todayStart.getTime();
  const weekdayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });

  // deliveries of the other days (today comes from the props)
  const [otherDay, setOtherDay] = useState<Record<string, DeliveryDto[]>>({});
  useEffect(() => {
    if (isToday || !providerId) return;
    let cancelled = false;
    getProviderDeliveries(providerId, selectedKey)
      .then(rows => { if (!cancelled) setOtherDay(prev => ({ ...prev, [selectedKey]: rows })); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isToday, providerId, selectedKey, deliveries.length]);

  const rows: Row[] = [...((isToday ? deliveries : otherDay[selectedKey]) ?? [])]
    .sort((a, b) => minutesOf(a.visitTime) - minutesOf(b.visitTime));

  // ---------- my position (to show the distance) ----------
  const [myPos, setMyPos] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      p => setMyPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {},
      { maximumAge: 60000, timeout: 8000 },
    );
  }, []);
  const distanceText = (d: Row) => {
    if (!myPos || d.residentLatitude == null || d.residentLongitude == null) return '';
    const km = haversineM(myPos, { lat: Number(d.residentLatitude), lng: Number(d.residentLongitude) }) / 1000;
    return `${km.toFixed(3)} km away`;
  };

  // products of that day: from the day's group, else the whole subscription
  const productText = (d: Row) => {
    const group = parseGroups(d.groupsJson)?.find(g => g.days.includes(selectedDay));
    const items = group?.items?.map(i => `${i.productName} - ${i.quantity}`).join(', ');
    return items || d.productDetails || '';
  };

  // ---------- buttons of the Current Task card ----------
  const [busy, setBusy] = useState<number | null>(null);
  const run = async (id: number, fn: () => Promise<void> | void) => {
    setBusy(id);
    try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : 'Action fail ho gaya'); }
    finally { setBusy(null); }
  };

  // current task = a service whose time started (or already on the way / arrived), else the next one today
  const current = isToday
    ? rows.find(d => ['started', 'on_the_way', 'arrived'].includes(deliveryPhase(d))) ??
      rows.find(d => deliveryPhase(d) === 'upcoming')
    : undefined;
  const timeline = rows.filter(d => d !== current);

  // small status text for the timeline cards
  const statusOf = (d: Row) => {
    const phase = deliveryPhase(d);
    if (phase === 'completed') return { text: 'Completed', cls: 'bg-emerald-100 text-emerald-700' };
    if (phase === 'declined') return { text: 'Declined', cls: 'bg-slate-100 text-slate-600' };
    if (isPast) return { text: 'Delayed', cls: 'bg-red-100 text-red-700' };
    if (isToday && phase === 'arrived') return { text: 'Arrived', cls: 'bg-orange-100 text-orange-700' };
    if (isToday && phase === 'on_the_way') return { text: 'On the way', cls: 'bg-blue-100 text-blue-700' };
    if (isToday && phase === 'started') return { text: 'Time started', cls: 'bg-green-100 text-green-700' };
    return { text: 'Upcoming', cls: 'bg-slate-100 text-slate-600' };
  };

  return (
    <div className="p-6 space-y-6 pb-24">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hello, {sessionUser?.name || 'there'} 👋</h1>
        <div className="mt-2 flex items-center gap-2">
          {outOfStation.active ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600">
              <span className="h-2 w-2 rounded-full bg-red-500" /> Out of Station
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
              <span className="h-2 w-2 rounded-full bg-green-500" /> Available
            </span>
          )}
          {serviceName && <span className="text-xs text-slate-500">{serviceName}</span>}
        </div>
      </div>

      {/* OOS Banner (read-only — managed from Schedule tab) */}
      {outOfStation.active && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border-2 border-red-200 bg-red-50 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
              <span className="font-bold text-red-700 text-sm">Out of Station</span>
            </div>
            <button onClick={onCancelOos} className="text-xs text-red-500 underline">Cancel</button>
          </div>
          <div className="space-y-1.5">
            {outOfStation.decisions.map(d => (
              <div key={d.subscriptionId} className="flex items-center gap-2.5">
                <div className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${d.action === 'skip' ? 'bg-red-100' : 'bg-teal-100'}`}>
                  {d.action === 'skip' ? <X className="w-3.5 h-3.5 text-red-600" /> : <ArrowRight className="w-3.5 h-3.5 text-teal-600" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">{d.serviceType} · {d.residentName}</p>
                  {d.action === 'alternate' && d.alternateName && (
                    <p className="text-[10px] text-teal-600">→ {d.alternateName}</p>
                  )}
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${d.action === 'skip' ? 'bg-red-100 text-red-700' : 'bg-teal-100 text-teal-700'}`}>
                  {d.action === 'skip' ? 'Paused' : 'Redirected'}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* OOS quick-action — only when not active */}
      {!outOfStation.active && onGoToSchedule && (
        <button
          onClick={onGoToSchedule}
          className="w-full flex items-center gap-3 p-3.5 bg-white border border-slate-200 rounded-2xl shadow-sm hover:border-red-300 hover:bg-red-50/30 transition-all text-left"
        >
          <span className="w-9 h-9 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
            <CalendarDays className="w-4 h-4 text-red-600" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-800">Out of Station</p>
            <p className="text-xs text-slate-500">Plan ahead — skip or redirect services</p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
      )}

      {/* Summary card */}
      <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
        <div className="flex items-start justify-between">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-600">
            <CheckCircle2 className="h-5 w-5 text-white" />
          </span>
          <span className="text-sm font-bold text-green-700">{weekdayName}</span>
        </div>
        <p className="mt-3 text-4xl font-bold text-slate-900">{rows.length}</p>
        <p className="text-sm text-slate-600">{weekdayName} Deliveries</p>
      </div>

      {/* Day selector: this week with real dates */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {weekDays.map((d, i) => (
          <button
            key={i}
            onClick={() => setSelectedIndex(i)}
            className={`flex-shrink-0 rounded-xl border px-4 py-2 text-center ${
              selectedIndex === i ? 'border-green-600 bg-green-600 text-white' : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <span className="block text-xs font-semibold">{DAY_CHIPS[i]}</span>
            <span className="block text-base font-bold">{d.getDate()}</span>
          </button>
        ))}
      </div>

      {/* Current Task (today only) */}
      {current && (() => {
        const phase = deliveryPhase(current);
        const canMove = phase === 'started' || phase === 'on_the_way';
        const dist = distanceText(current);
        return (
          <section>
            <h2 className="mb-3 text-lg font-bold text-slate-900">Current Task</h2>
            <div className="rounded-2xl bg-green-600 p-5 text-white shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-sm">Next Delivery</span>
                <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">{time12(current.visitTime)}</span>
              </div>
              <div className="mt-3 flex items-start justify-between gap-3">
                <p className="text-xl font-bold uppercase">{current.residentName || 'Resident'}</p>
                {dist && <span className="flex flex-shrink-0 items-center gap-1 text-xs"><MapPin className="h-3.5 w-3.5" />{dist}</span>}
              </div>
              {productText(current) && <p className="mt-3 text-sm">{productText(current)}</p>}
              <div className="mt-3 space-y-2 text-sm">
                <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 flex-shrink-0" /><span>{current.residentAddress || 'Address not added'}</span></p>
                <p className="flex items-center gap-2">
                  <Clock className="h-4 w-4 flex-shrink-0" />
                  {todayStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {time12(current.visitTime)} - {time12(current.visitEndTime)}
                </p>
                <p className="flex items-center gap-2"><Package className="h-4 w-4 flex-shrink-0" />{current.serviceName}</p>
              </div>

              {current.residentNote && (
                <p className="mt-3 rounded-xl bg-white/15 p-3 text-xs">Note: {current.residentNote}</p>
              )}

              <div className="mt-4">
                {phase === 'arrived' ? (
                  <p className="flex items-center justify-center gap-2 rounded-xl bg-white/15 py-2.5 text-xs font-semibold">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Waiting for the resident&apos;s OK...
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      disabled={!canMove || busy === current.subscriptionId}
                      onClick={() => run(current.subscriptionId, () => onNavigate(current))}
                      className="flex items-center justify-center gap-2 rounded-full border border-white py-2.5 text-sm font-semibold disabled:opacity-50"
                    >
                      <Navigation className="h-4 w-4" /> Navigate
                    </button>
                    <button
                      disabled={!canMove || busy === current.subscriptionId}
                      onClick={() => run(current.subscriptionId, () => onArrived(current))}
                      className="flex items-center justify-center gap-2 rounded-full border border-white py-2.5 text-sm font-semibold disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Mark Arrived
                    </button>
                  </div>
                )}
                {phase === 'upcoming' && (
                  <p className="mt-2 text-center text-xs text-white/80">Buttons work when the service time starts ({time12(current.visitTime)}).</p>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {/* Timeline of the selected day */}
      <section>
        <h2 className="mb-3 text-lg font-bold text-slate-900">{weekdayName}&apos;s Timeline</h2>
        {rows.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
            No deliveries on {weekdayName}.
          </div>
        ) : timeline.length === 0 ? (
          <p className="text-sm text-slate-500">No other deliveries.</p>
        ) : (
          <div className="space-y-4">
            {timeline.map(d => {
              const st = statusOf(d);
              const dist = distanceText(d);
              return (
                <div key={`${d.subscriptionId}-${selectedKey}`}>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                      {time12(d.visitTime)}
                    </span>
                    <span className="text-slate-700">{d.serviceName}</span>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-bold uppercase text-slate-900">{d.residentName || 'Resident'}</p>
                      {dist ? (
                        <span className="flex flex-shrink-0 items-center gap-1 text-xs text-slate-500"><MapPin className="h-3.5 w-3.5" />{dist}</span>
                      ) : (
                        <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${st.cls}`}>{st.text}</span>
                      )}
                    </div>
                    {productText(d) && <p className="mt-1 text-sm text-slate-600">{productText(d)}</p>}
                    <p className="mt-2 flex items-start gap-2 text-xs text-slate-500"><MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />{d.residentAddress || 'Address not added'}</p>
                    <div className="mt-1 flex items-center justify-between">
                      <p className="flex items-center gap-2 text-xs text-slate-500"><Clock className="h-3.5 w-3.5" />{time12(d.visitTime)} - {time12(d.visitEndTime)}</p>
                      {dist && <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${st.cls}`}>{st.text}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};