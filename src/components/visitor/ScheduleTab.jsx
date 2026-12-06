'use client';

import React, { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, AlertTriangle, CheckCircle2, ArrowRight, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MOCK_SUBSCRIPTIONS } from '@/data/mock';

import { expandDays } from '@/utils/communityMappers';

import { MonthServices } from '@/components/shared/MonthServices';
import { toast } from 'sonner';

// ─── Exported types (consumed by VisitorApp + HomeTab) ───────────────────────

// ─── Internal helpers ─────────────────────────────────────────────────────────
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// "Monday,Wednesday" / "Daily" / "Mon-Fri"  ->  ['Mon','Wed'] (the old version could not read full day names)
function getScheduleDays(schedule) {
  return expandDays(schedule);
}

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SUN_FIRST = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const hhmm12 = (value) => {
  const m = value.match(/^(\d{1,2}):(\d{2})/);
  if (!m || /am|pm/i.test(value)) return value;
  const h = Number(m[1]);
  return `${String(h % 12 || 12).padStart(2, '0')}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
};
const minutesOf = (value) => {
  const m = value.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return 0;
  let h = Number(m[1]);
  const p = m[3]?.toUpperCase();
  if (p === 'PM' && h !== 12) h += 12;
  if (p === 'AM' && h === 12) h = 0;
  return h * 60 + Number(m[2]);
};

function getServicesForDate(dateStr, subs) {
  const dayName = DAY_LABELS[new Date(dateStr + 'T00:00:00').getDay()];
  return subs.filter((s) => s.status === 'Active' && (!s.startDate || s.startDate <= dateStr) &&
    (s.groups?.length ? s.groups.some((group) => group.days.includes(dayName)) : getScheduleDays(s.schedule).includes(dayName)));
}

function toDateStr(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function todayStr() {
  const t = new Date();
  return toDateStr(t.getFullYear(), t.getMonth(), t.getDate());
}

// ─── Component ────────────────────────────────────────────────────────────────

function summarizeCoverage(decisions) {
  const services = new Map();
  for (const decision of decisions) {
    const serviceKey = JSON.stringify([
      decision.residentId ?? `subscription:${decision.subscriptionId}`,
      decision.serviceType,
    ]);
    if (!services.has(serviceKey)) {
      services.set(serviceKey, {
        key: serviceKey,
        residentName: decision.residentName,
        serviceType: decision.serviceType,
        dates: new Set(),
        outcomes: new Map(),
      });
    }

    const service = services.get(serviceKey);
    const status = decision.action === 'skip'
      ? 'Paused'
      : (decision.coverageStatus || 'Pending').toLowerCase();
    const outcomeKey = JSON.stringify([decision.action, decision.alternateId ?? decision.alternateName, status]);
    if (!service.outcomes.has(outcomeKey)) {
      service.outcomes.set(outcomeKey, {
        key: outcomeKey,
        action: decision.action,
        alternateName: decision.alternateName,
        status,
        dates: new Set(),
      });
    }

    if (decision.date) {
      service.dates.add(decision.date);
      service.outcomes.get(outcomeKey).dates.add(decision.date);
    }
  }

  return [...services.values()];
}

const coverageDateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export const VisitorSchedule = ({
  alternates,
  outOfStation,
  onOosChange,
  onViewClient,
  subscriptions,
  assignments,
  deliveryRedirects,
  shifts = [],
  onAddAlternate,
  onSaveOutOfStation,
  onCancelOutOfStation,
}) => {
  const allSubs = subscriptions ?? MOCK_SUBSCRIPTIONS;
  // `subscriptions` already holds ONLY this provider's households (the old filter on the fake id 'v1' hid everybody else's clients)
  const myClients = allSubs.filter((s) => s.status === 'Active');
  const today = todayStr();

  const [oosStep, setOosStep] = useState('idle');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(null);
  const [serviceActions, setServiceActions] = useState({});
  const [serviceAlternateIds, setServiceAlternateIds] = useState({});
  const [providerConfirmed, setProviderConfirmed] = useState({});
  const [providerFlow, setProviderFlow] = useState(null);

  const setAction = (subId, action) => {
    setServiceActions((prev) => ({ ...prev, [subId]: action }));
    if (action !== 'alternate') {
      setServiceAlternateIds((prev) => {
        const n = { ...prev };
        delete n[subId];
        return n;
      });
      setProviderConfirmed((prev) => {
        const next = { ...prev };
        delete next[subId];
        return next;
      });
    }
  };

  const matchesService = (profession, serviceType) => {
    const normalize = (value) => value.toLowerCase().replace(/delivery|man|collector|\s/g, '');
    const professionKey = normalize(profession);
    const serviceKey = normalize(serviceType);
    return professionKey.includes(serviceKey) || serviceKey.includes(professionKey);
  };

  const startProviderFlow = (subId) => {
    setServiceActions((prev) => ({ ...prev, [subId]: 'alternate' }));
    setServiceAlternateIds((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
    setProviderConfirmed((prev) => ({ ...prev, [subId]: false }));
    setProviderFlow({ subId, step: 'select' });
  };

  const cancelProviderFlow = (subId) => {
    setServiceActions((prev) => ({ ...prev, [subId]: undefined }));
    setServiceAlternateIds((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
    setProviderConfirmed((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
    setProviderFlow(null);
  };

  const selectProvider = (subId, providerId) => {
    setServiceAlternateIds((prev) => ({ ...prev, [subId]: providerId }));
    setProviderFlow({ subId, step: 'confirm' });
  };

  const submitProviderRequest = (subId) => {
    const provider = alternates.find((item) => item.id === serviceAlternateIds[subId]);
    if (!provider) return;
    setProviderConfirmed((prev) => ({ ...prev, [subId]: true }));
    setProviderFlow(null);
    toast.success(`${provider.name} selected for coverage`);
  };

  const servicesForDay = selectedDate ? getServicesForDate(selectedDate, myClients) : [];
  const alternateServices = servicesForDay.filter((s) => serviceActions[s.id] === 'alternate');
  const hasAnyAction = servicesForDay.some((s) => serviceActions[s.id]);

  const handleSubmit = () => {
    const unassigned = alternateServices.find((s) => !providerConfirmed[s.id]);
    if (unassigned) {
      toast.error(`Submit a provider request for ${unassigned.residentName}`);
      return;
    }
    confirmOos();
  };

  const confirmOos = async () => {
    if (!selectedDate) return;
    const decisions = servicesForDay
      .filter((s) => serviceActions[s.id] === 'skip' || serviceActions[s.id] === 'alternate')
      .map((s) => {
        const action = serviceActions[s.id];
        const alt = alternates.find((a) => a.id === serviceAlternateIds[s.id]);
        return {
          subscriptionId: s.id,
          serviceType: s.serviceType,
          residentId: s.residentId,
          residentName: s.residentName,
          date: selectedDate,
          action,
          alternateId: alt?.id,
          coverageStatus: action === 'alternate' ? 'PENDING' : null,
          alternateName: alt?.name,
        };
      });
    try {
      if (onSaveOutOfStation) await onSaveOutOfStation(selectedDate, decisions);
      onOosChange({ active: true, decisions });
      setOosStep('success');
      toast.success('Out of Station database mein save ho gaya');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Out of Station save nahi ho saka');
    }
  };

  const handleCancelOos = async () => {
    try {
      if (onCancelOutOfStation) await onCancelOutOfStation();
      onOosChange({ active: false, decisions: [] });
      setOosStep('idle');
      setSelectedDate(null);
      setServiceActions({});
      setServiceAlternateIds({});
      setProviderConfirmed({});
      setProviderFlow(null);
      toast.success('Out of Station cancelled. All services resumed.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Cancel nahi ho saka');
    }
  };

  // Calendar grid cells
  const calendarCells = (() => {
    const y = calendarMonth.getFullYear();
    const m = calendarMonth.getMonth();
    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  })();

  // ── CALENDAR SCREEN ──────────────────────────────────────────────────────
  if (oosStep === 'calendar') {
    return (
      <div className="h-full bg-slate-50 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 bg-white border-b border-slate-100 flex items-center gap-3 shadow-sm flex-shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setOosStep('idle');
                setSelectedDate(null);
                setServiceActions({});
                setServiceAlternateIds({});
                setProviderConfirmed({});
                setProviderFlow(null);
              }}
              className="p-2 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5 text-slate-600" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Out of Station</h1>
              <p className="text-slate-500 text-xs">Select a day to manage your services</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pb-8">
          {/* Calendar card */}
          <div className="bg-white mx-4 mt-4 rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100">
              <button
                onClick={() => setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center hover:bg-slate-100"
              >
                <ChevronLeft className="w-4 h-4 text-slate-600" />
              </button>
              <span className="font-bold text-slate-900 text-sm">
                {MONTH_NAMES[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
              </span>
              <button
                onClick={() => setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center hover:bg-slate-100"
              >
                <ChevronRight className="w-4 h-4 text-slate-600" />
              </button>
            </div>
            <div className="grid grid-cols-7 px-2 py-1.5 bg-slate-50">
              {DAY_LABELS.map((d) => (
                <div key={d} className="text-center text-[10px] font-bold text-slate-400">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5 px-2 pb-2">
              {calendarCells.map((day, i) => {
                if (!day) return <div key={i} />;
                const ds = toDateStr(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
                const isToday = ds === today;
                const isSelected = selectedDate === ds;
                const isPast = ds < today;
                return (
                  <button
                    key={i}
                    disabled={isPast}
                    onClick={() => {
                      setSelectedDate(isSelected ? null : ds);
                      setServiceActions({});
                      setServiceAlternateIds({});
                      setProviderConfirmed({});
                      setProviderFlow(null);
                    }}
                    className={`mx-auto w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                      isPast
                        ? 'text-slate-200 cursor-not-allowed'
                        : isSelected
                          ? 'bg-red-500 text-white shadow-md'
                          : isToday
                            ? 'bg-red-50 text-red-600 ring-2 ring-red-200'
                            : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Services table for selected date */}
          <AnimatePresence>
            {selectedDate && (
              <motion.div
                key={selectedDate}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="mx-4 mt-4 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
                  <p className="text-xs font-bold text-slate-700">
                    Services on{' '}
                    {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </p>
                </div>

                {servicesForDay.length === 0 ? (
                  <div className="p-8 text-center">
                    <CheckCircle2 className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                    <p className="text-sm text-slate-500">No services scheduled for this day</p>
                  </div>
                ) : (
                  <>
                    <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-600">Choose what happens to each service</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Choose Self, Don&apos;t take, or Service provider from the dropdown.
                      </p>
                    </div>

                    {servicesForDay.map((sub) => {
                      const action = serviceActions[sub.id];
                      const provider = alternates.find((item) => item.id === serviceAlternateIds[sub.id]);
                      return (
                        <div key={sub.id} className="border-b border-slate-100 px-4 py-4 last:border-b-0">
                          <div>
                            <p className="text-sm font-bold text-slate-900">{sub.serviceType}</p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {sub.residentName} · {sub.visitTime}
                            </p>
                          </div>
                          <label className="mb-1.5 mt-3 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                            Coverage option
                          </label>
                          <select
                            value={action ?? ''}
                            onChange={(event) => {
                              const value = event.target.value;
                              if (value === 'alternate') startProviderFlow(sub.id);
                              else setAction(sub.id, value);
                            }}
                            className={`w-full rounded-xl border px-3 py-3 text-sm font-bold outline-none focus:ring-2 ${
                              action === 'self'
                                ? 'border-green-300 bg-green-50 text-green-800 focus:ring-green-200'
                                : action === 'skip'
                                  ? 'border-red-300 bg-red-50 text-red-800 focus:ring-red-200'
                                  : action === 'alternate'
                                    ? 'border-teal-300 bg-teal-50 text-teal-800 focus:ring-teal-200'
                                    : 'border-slate-200 bg-white text-slate-600 focus:ring-teal-200'
                            }`}
                          >
                            <option value="" disabled>
                              Choose an option
                            </option>
                            <option value="self">Self — keep this service</option>
                            <option value="skip">Don&apos;t take — pause this service</option>
                            <option value="alternate">Coworker — transfer service</option>
                          </select>

                          {action === 'self' && (
                            <p className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-[11px] font-medium text-green-700">
                              You will continue handling this resident yourself.
                            </p>
                          )}
                          {action === 'skip' && (
                            <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                              This resident&apos;s service will be paused for the selected day.
                            </p>
                          )}
                          {action === 'alternate' && providerConfirmed[sub.id] && provider && (
                            <button
                              type="button"
                              onClick={() => setProviderFlow({ subId: sub.id, step: 'confirm' })}
                              className="mt-2 flex w-full items-center justify-between rounded-xl bg-teal-50 px-3 py-2.5 text-left"
                            >
                              <span>
                                <span className="block text-[11px] font-bold text-teal-800">Coworker selected</span>
                                <span className="block text-[10px] text-teal-600">
                                  {provider.name} · {provider.profession}
                                </span>
                              </span>
                              <span className="text-[11px] font-bold text-teal-700">Edit</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Submit */}
          {selectedDate && servicesForDay.length > 0 && (
            <div className="px-4 mt-4">
              <button
                disabled={!hasAnyAction}
                onClick={handleSubmit}
                className={`w-full py-3.5 rounded-2xl font-bold text-sm transition-all ${
                  hasAnyAction ? 'bg-red-500 text-white shadow-lg hover:bg-red-600' : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                Confirm Changes
              </button>
            </div>
          )}
        </div>

        {providerFlow &&
          (() => {
            const sub = servicesForDay.find((item) => item.id === providerFlow.subId);
            if (!sub) return null;
            const matchingProviders = alternates.filter((provider) => provider.linkedUserId && matchesService(provider.profession, sub.serviceType));
            const selectedProvider = alternates.find((provider) => provider.id === serviceAlternateIds[sub.id]);

            return (
              <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]">
                <motion.div
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="max-h-[88vh] w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl"
                >
                  <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
                    <div>
                      <p className="text-base font-bold text-slate-900">
                        {providerFlow.step === 'select' ? 'Choose coworker' : 'Confirm service transfer'}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {providerFlow.step === 'select'
                          ? `Only providers offering ${sub.serviceType}`
                          : `${sub.residentName} · ${sub.visitTime}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => cancelProviderFlow(sub.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100"
                    >
                      <X className="h-4 w-4 text-slate-600" />
                    </button>
                  </div>

                  <div className="max-h-[calc(88vh-80px)] overflow-y-auto p-4">
                    {providerFlow.step === 'select' &&
                      (matchingProviders.length > 0 ? (
                        <div className="space-y-2">
                          {matchingProviders.map((provider) => (
                            <button
                              key={provider.id}
                              type="button"
                              onClick={() => selectProvider(sub.id, provider.id)}
                              className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 p-3 text-left hover:border-teal-300 hover:bg-teal-50"
                            >
                              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-teal-100 text-xs font-bold text-teal-700">
                                {provider.name
                                  .split(' ')
                                  .map((word) => word[0])
                                  .slice(0, 2)
                                  .join('')}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-bold text-slate-900">{provider.name}</span>
                                <span className="block text-xs text-slate-500">
                                  {provider.profession} · {provider.relationship}
                                </span>
                              </span>
                              <ChevronRight className="h-4 w-4 text-slate-400" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-2xl border-2 border-dashed border-slate-200 py-10 text-center">
                          <AlertTriangle className="mx-auto h-7 w-7 text-slate-300" />
                          <p className="mt-2 text-sm font-bold text-slate-700">No matching coworkers</p>
                          <p className="mx-auto mt-1 max-w-[240px] text-xs text-slate-400">
                            Invite a coworker who provides {sub.serviceType}.
                          </p>
                        </div>
                      ))}

                    {providerFlow.step === 'confirm' && selectedProvider && (
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-teal-100 bg-teal-50 p-4">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-teal-600">Specific service</p>
                          <p className="mt-1 text-sm font-bold text-slate-900">{sub.serviceType}</p>
                          <p className="mt-1 text-xs text-slate-500">{sub.residentName}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{sub.residentAddress}</p>
                          <div className="my-3 h-px bg-teal-100" />
                          <p className="text-[10px] font-bold uppercase tracking-wide text-teal-600">Transfer to</p>
                          <div className="mt-2 flex items-center gap-3">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-xs font-bold text-teal-700">
                              {selectedProvider.name
                                .split(' ')
                                .map((word) => word[0])
                                .slice(0, 2)
                                .join('')}
                            </span>
                            <div>
                              <p className="text-sm font-bold text-slate-900">{selectedProvider.name}</p>
                              <p className="text-xs text-slate-500">{selectedProvider.profession}</p>
                            </div>
                          </div>
                        </div>

                        <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-700">
                          Confirm the changes to send a coverage request for this resident.
                        </p>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => cancelProviderFlow(sub.id)}
                            className="rounded-xl border border-slate-200 py-3 text-xs font-bold text-slate-600"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => submitProviderRequest(sub.id)}
                            className="rounded-xl bg-teal-600 py-3 text-xs font-bold text-white"
                          >
                            Confirm assignment
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            );
          })()}
      </div>
    );
  }

  // ── SUCCESS SCREEN ───────────────────────────────────────────────────────
  if (oosStep === 'success') {
    const skipped = outOfStation.decisions.filter((d) => d.action === 'skip');
    const redirected = outOfStation.decisions.filter((d) => d.action === 'alternate');
    return (
      <div className="h-full bg-slate-50 flex flex-col items-center justify-center p-6 pb-24">
        <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center w-full">
          <div className="w-20 h-20 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-10 h-10 text-teal-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-1">Out of Station Set</h2>
          {selectedDate && (
            <p className="text-sm text-slate-500 mb-6">
              {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          )}
          {skipped.length > 0 && (
            <div className="bg-red-50 border border-red-100 rounded-2xl p-4 mb-3 text-left w-full">
              <p className="text-xs font-bold text-red-700 mb-2 uppercase tracking-wide">Paused</p>
              {skipped.map((d) => (
                <p key={d.decisionId ?? `${d.subscriptionId}:${d.date}`} className="text-sm text-slate-700">
                  • {d.serviceType} — {d.residentName}
                </p>
              ))}
            </div>
          )}
          {redirected.length > 0 && (
            <div className="bg-teal-50 border border-teal-100 rounded-2xl p-4 text-left w-full">
              <p className="text-xs font-bold text-teal-700 mb-2 uppercase tracking-wide">Coverage requests sent</p>
              {redirected.map((d) => (
                <p key={d.decisionId ?? `${d.subscriptionId}:${d.date}`} className="text-sm text-slate-700">
                  • {d.serviceType} → <span className="font-semibold">{d.alternateName}</span>
                </p>
              ))}
            </div>
          )}
          <div className="mt-6 space-y-3 w-full">
            {onAddAlternate && (
              <button
                onClick={onAddAlternate}
                className="w-full py-3.5 bg-indigo-600 text-white rounded-2xl font-bold text-sm hover:bg-indigo-700 flex items-center justify-center gap-2"
              >
                <ArrowRight className="w-4 h-4" />
                Add Coworker
              </button>
            )}
            <button
              onClick={() => setOosStep('idle')}
              className="w-full py-3.5 bg-teal-600 text-white rounded-2xl font-bold text-sm hover:bg-teal-700"
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // ── MAIN SCHEDULE VIEW ───────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-6 pb-24">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Schedule</h1>
        <p className="text-slate-500 text-sm">Out of station and your week · build 2026-11-23</p>
      </div>

      {/* OOS Banner or Button */}
      {outOfStation.active ? (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border-2 border-red-200 bg-red-50 p-4"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
              <span className="font-bold text-red-700 text-sm">Out of Station Active</span>
            </div>
            <button onClick={handleCancelOos} className="text-xs text-red-500 underline">
              Cancel
            </button>
          </div>
          <div className="space-y-1">
            {summarizeCoverage(outOfStation.decisions).map((service) => {
              const outcomes = [...service.outcomes.values()];
              const paused = outcomes.every((outcome) => outcome.action === 'skip');
              return (
                <div key={service.key} className="flex items-center gap-2.5 border-b border-red-100 py-1.5 last:border-0">
                  <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${paused ? 'bg-red-100' : 'bg-teal-100'}`}>
                    {paused ? <X className="h-3.5 w-3.5 text-red-600" /> : <ArrowRight className="h-3.5 w-3.5 text-teal-600" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {service.serviceType} &middot; {service.residentName}
                    </p>
                    {outcomes.map((outcome) => (
                      <div key={outcome.key} className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-teal-700">
                          {outcome.alternateName && <>→ {outcome.alternateName}</>}
                          {service.dates.size > 1 && (
                            <span className="ml-1 text-slate-600">
                              {[...outcome.dates].sort().map((date) =>
                                coverageDateFormat.format(new Date(date + 'T00:00:00Z')),
                              ).join(', ')}
                            </span>
                          )}
                        </span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${outcome.action === 'skip' ? 'bg-red-100 text-red-700' : 'bg-teal-100 text-teal-700'}`}>
                          {outcome.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      ) : (
        <button
          onClick={() => setOosStep('calendar')}
          className="w-full flex items-center gap-3 p-3.5 bg-white border border-slate-200 rounded-2xl shadow-sm hover:border-red-300 hover:bg-red-50/30 transition-all text-left"
        >
          <span className="w-9 h-9 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
            <CalendarIcon className="w-4 h-4 text-red-600" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-800">Out of Station</p>
            <p className="text-xs text-slate-500">Select days and manage your services</p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
      )}

      <MonthServices
        viewer="provider"
        subscriptions={allSubs}
        assignments={assignments}
        deliveryRedirects={deliveryRedirects}
        onOpen={onViewClient}
        badges={Object.fromEntries(
          outOfStation.decisions.map((d) => [
            d.subscriptionId + ':' + d.date,
            d.action === 'skip' ? 'Paused - out of station' : `Coverage ${(d.coverageStatus || 'PENDING').toLowerCase()}`,
          ]),
        )}
      />
    </div>
  );
};
