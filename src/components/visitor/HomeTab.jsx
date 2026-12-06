'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, X, CheckCircle2, MapPin, Clock, Package, Navigation, Loader2, CalendarDays, ChevronRight, StickyNote } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';

import { useAppState } from '@/context/AppState';
import { getProviderDeliveries } from '@/services/communityService';
import { parseGroups } from '@/utils/communityMappers';
import { PHASE_LABEL, deliveryDateKey, deliveryPhase, isDeliveryNavigationOpen, minutesOf, time12 } from '@/utils/deliveryTime';
import { deliveryDistanceM, orderTodayDeliveries } from '@/utils/map/deliveryOrder';

const DAY_CHIPS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JS_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function ResidentInstruction({ note, className }) {
  if (!note) return null;

  return (
    <div className={`mt-3 rounded-xl p-3 ${className}`}>
      <p className="flex items-center gap-1.5 text-xs font-semibold">
        <StickyNote className="h-3.5 w-3.5 shrink-0" /> Instruction from resident
      </p>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm">{note}</p>
    </div>
  );
}

export const VisitorHome = ({ onCancelOos, outOfStation, onGoToSchedule, serviceName, providerId, deliveries, position, onNavigate, onArrived }) => {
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
  const selectedKey = deliveryDateKey(selectedDate);
  const selectedDay = JS_DAYS[selectedDate.getDay()];
  const isToday = selectedDate.getTime() === todayStart.getTime();

  const weekdayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });

  // deliveries of the other days (today comes from the props)
  const [otherDay, setOtherDay] = useState({});
  useEffect(() => {
    if (isToday || !providerId) return;
    let cancelled = false;
    getProviderDeliveries(providerId, selectedKey)
      .then((rows) => {
        if (!cancelled) setOtherDay((prev) => ({ ...prev, [selectedKey]: rows }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isToday, providerId, selectedKey, deliveries]);

  const rows = isToday
    ? orderTodayDeliveries(deliveries ?? [], position, now)
    : [...(otherDay[selectedKey] ?? [])]
      .sort((a, b) => minutesOf(a.visitTime) - minutesOf(b.visitTime))
      .map((delivery) => ({ delivery, phase: deliveryPhase(delivery, now), distanceM: deliveryDistanceM(delivery, position) }));
  const distanceText = (distanceM) => distanceM == null ? '' : `${(distanceM / 1000).toFixed(3)} km away`;

  // products of that day: from the day's group, else the whole subscription
  const productText = (d) => {
    const group = parseGroups(d.groupsJson)?.find((g) => g.days.includes(selectedDay));
    const items = group?.items?.map((i) => `${i.productName} - ${i.quantity}`).join(', ');
    return items || d.productDetails || '';
  };

  // ---------- buttons of the Current Task card ----------
  const [busy, setBusy] = useState(null);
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

  const currentTask = isToday
    ? rows.find(({ phase }) => ['started', 'on_the_way', 'arrived', 'upcoming'].includes(phase))
    : undefined;
  const timeline = rows.filter((row) => row !== currentTask);

  // small status text for the timeline cards
  const statusOf = (phase) => {
    const colors = {
      completed: 'bg-emerald-100 text-emerald-700',
      delayed: 'bg-red-100 text-red-700',
      arrived: 'bg-orange-100 text-orange-700',
      on_the_way: 'bg-blue-100 text-blue-700',
      started: 'bg-green-100 text-green-700',
    };
    return { text: PHASE_LABEL[phase], cls: colors[phase] ?? 'bg-slate-100 text-slate-600' };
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
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border-2 border-red-200 bg-red-50 p-4"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
              <span className="font-bold text-red-700 text-sm">Out of Station</span>
            </div>
            <button onClick={onCancelOos} className="text-xs text-red-500 underline">
              Cancel
            </button>
          </div>
          <div className="space-y-1.5">
            {outOfStation.decisions.map((d) => (
              <div key={d.decisionId ?? `${d.subscriptionId}:${d.date}`} className="flex items-center gap-2.5">
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 ${d.action === 'skip' ? 'bg-red-100' : 'bg-teal-100'}`}
                >
                  {d.action === 'skip' ? <X className="w-3.5 h-3.5 text-red-600" /> : <ArrowRight className="w-3.5 h-3.5 text-teal-600" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    {d.serviceType} · {d.residentName}
                  </p>
                  {d.action === 'alternate' && d.alternateName && <p className="text-[10px] text-teal-600">→ {d.alternateName}</p>}
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${d.action === 'skip' ? 'bg-red-100 text-red-700' : 'bg-teal-100 text-teal-700'}`}
                >
                  {d.action === 'skip' ? 'Paused' : (d.coverageStatus || 'Pending').toLowerCase()}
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
      {currentTask &&
        (() => {
          const { delivery: current, phase, distanceM } = currentTask;
          const canMove = ['started', 'on_the_way'].includes(phase);
          const dist = distanceText(distanceM);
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
                  {dist && (
                    <span className="flex flex-shrink-0 items-center gap-1 text-xs">
                      <MapPin className="h-3.5 w-3.5" />
                      {dist}
                    </span>
                  )}
                </div>
                {productText(current) && <p className="mt-3 text-sm">{productText(current)}</p>}
                <div className="mt-3 space-y-2 text-sm">
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <span>{current.residentAddress || 'Address not added'}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="h-4 w-4 flex-shrink-0" />
                    {todayStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {time12(current.visitTime)} -{' '}
                    {time12(current.visitEndTime)}
                  </p>
                  <p className="flex items-center gap-2">
                    <Package className="h-4 w-4 flex-shrink-0" />
                    {current.serviceName}
                  </p>
                </div>

                <ResidentInstruction note={current.residentNote} className="bg-white/15" />

                <div className="mt-4">
                  {phase === 'arrived' ? (
                    <p className="flex items-center justify-center gap-2 rounded-xl bg-white/15 py-2.5 text-xs font-semibold">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Waiting for the resident&apos;s OK...
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        disabled={!canMove || !isDeliveryNavigationOpen(current, now) || busy === current.subscriptionId}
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
                    <p className="mt-2 text-center text-xs text-white/80">
                      Buttons work when the service time starts ({time12(current.visitTime)}).
                    </p>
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
            {timeline.map(({ delivery: d, phase, distanceM }) => {
              const st = statusOf(phase);
              const dist = distanceText(distanceM);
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
                        <span className="flex flex-shrink-0 items-center gap-1 text-xs text-slate-500">
                          <MapPin className="h-3.5 w-3.5" />
                          {dist}
                        </span>
                      ) : (
                        <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${st.cls}`}>{st.text}</span>
                      )}
                    </div>
                    {productText(d) && <p className="mt-1 text-sm text-slate-600">{productText(d)}</p>}
                    <p className="mt-2 flex items-start gap-2 text-xs text-slate-500">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                      {d.residentAddress || 'Address not added'}
                    </p>
                    <div className="mt-1 flex items-center justify-between">
                      <p className="flex items-center gap-2 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        {time12(d.visitTime)} - {time12(d.visitEndTime)}
                      </p>
                      {dist && <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${st.cls}`}>{st.text}</span>}
                    </div>
                    <ResidentInstruction note={d.residentNote} className="bg-amber-50 text-amber-900" />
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
