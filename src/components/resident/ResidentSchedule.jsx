
'use client';

import { MonthServices } from '@/components/shared/MonthServices';
import { expandDays } from '@/utils/communityMappers';
import { time12 } from '@/utils/deliveryTime';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar as CalendarIcon,
  ChevronRight,
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  X,
  CheckCircle2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { MOCK_SUBSCRIPTIONS, MOCK_ATTENDANCE } from '@/data/mock';

import { Badge, Button, Initials } from '@/components/ui/common';
import { toast } from 'sonner';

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

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year, month) {
  return new Date(year, month, 1).getDay();
}

function formatOosDates(dates) {
  if (dates.length === 0) return 'No dates selected';

  const sorted = [...dates];

  const formatted = sorted.map((d) => {
    const dt = new Date(d + 'T00:00:00');

    return dt.toLocaleDateString('en-PK', {
      day: 'numeric',
      month: 'short',
    });
  });

  if (formatted.length <= 4) return formatted.join(', ');

  return `${formatted.slice(0, 3).join(', ')} + ${formatted.length - 3} more`;
}

export const ResidentSchedule = ({
  onViewSubscription,
  outOfStation,
  onOutOfStationChange,
  neighbours: contacts = [],
  onAddAlternate,
  subscriptions,
  deliveries,
  assignments,
  onSaveOutOfStation,
  onCancelOutOfStation,
}) => {
  const router = useRouter();

  const mySubscriptions =
    subscriptions ?? MOCK_SUBSCRIPTIONS.filter((s) => s.residentId === 'r1');

  const neighbours = contacts.filter((contact) => contact.linkedUserId);

  const [oosStep, setOosStep] = useState('idle');

  const today = new Date();

  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [oosPickedDates, setOosPickedDates] = useState([]);

  const [serviceActions, setServiceActions] = useState({});
  const [serviceNeighbours, setServiceNeighbours] = useState({});
  const [allocationConfirmed, setAllocationConfirmed] = useState({});
  const [neighbourFlow, setNeighbourFlow] = useState(null);

  const getServiceActivity = (subscriptionId) => {
    const records = MOCK_ATTENDANCE.filter(
      (a) => a.subscriptionId === subscriptionId
    );

    const serviceDays = records.filter(
      (a) => a.status === 'Present'
    ).length;

    const leaveDays = records.filter(
      (a) => a.status === 'Absent' || a.status === 'OutOfStation'
    ).length;

    return { serviceDays, leaveDays };
  };

  const getNextDeliveryTime = (subscription) => {
    const ref = new Date('2026-02-27');

    const [hours, minutes] = subscription.visitTime.split(':');
    const period = subscription.visitTime.split(' ')[1];

    let hour = parseInt(hours);

    if (period === 'PM' && hour !== 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;

    const next = new Date(ref);

    next.setHours(hour, parseInt(minutes), 0, 0);

    if (next < ref) next.setDate(next.getDate() + 1);

    return next;
  };

  const sortedSubscriptions = [...mySubscriptions]
    .map((sub) => ({
      ...sub,
      nextDeliveryDate: getNextDeliveryTime(sub),
    }))
    .sort(
      (a, b) =>
        a.nextDeliveryDate.getTime() - b.nextDeliveryDate.getTime()
    );

  const todayStr = `${today.getFullYear()}-${String(
    today.getMonth() + 1
  ).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const toggleDate = (dateStr) => {
    if (dateStr < todayStr) return;

    setOosPickedDates((prev) =>
      prev.includes(dateStr)
        ? prev.filter((d) => d !== dateStr)
        : [...prev, dateStr]
    );
  };

  const prevCalMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const nextCalMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const buildCalendarCells = () => {
    const daysInMonth = getDaysInMonth(calYear, calMonth);
    const firstDay = getFirstDayOfMonth(calYear, calMonth);

    const cells = [];

    for (let i = 0; i < firstDay; i++) {
      cells.push({ day: null, dateStr: '' });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(
        2,
        '0'
      )}-${String(d).padStart(2, '0')}`;

      cells.push({ day: d, dateStr });
    }

    return cells;
  };

  const clearNeighbourChanges = (subId) => {
    setServiceNeighbours((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });

    setAllocationConfirmed((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
  };

  const setAction = (subId, action) => {
    if (action === 'alternate') {
      setServiceActions((prev) => ({
        ...prev,
        [subId]: prev[subId] === 'alternate' ? undefined : 'alternate',
      }));

      if (serviceActions[subId] === 'alternate') {
        clearNeighbourChanges(subId);
      }

      return;
    }

    setServiceActions((prev) => ({
      ...prev,
      [subId]: action,
    }));

    clearNeighbourChanges(subId);
  };

  // The whole delivery goes to ONE neighbour — there is no splitting.
  const startNeighbourFlow = (subId) => {
    setServiceActions((prev) => ({
      ...prev,
      [subId]: 'alternate',
    }));

    clearNeighbourChanges(subId);

    setNeighbourFlow({
      subId,
      step: 'select',
    });
  };

  const selectNeighbour = (subId, neighbourId) => {
    setServiceNeighbours((prev) => ({
      ...prev,
      [subId]: [neighbourId],
    }));

    setAllocationConfirmed((prev) => ({
      ...prev,
      [subId]: false,
    }));

    setNeighbourFlow({
      subId,
      step: 'confirm',
    });
  };

  const submitNeighbourRequest = (subId) => {
    const neighbour = neighbours.find(
      (nb) => nb.id === serviceNeighbours[subId]?.[0]
    );

    if (!neighbour) {
      toast.error('Select a neighbour');
      return;
    }

    setAllocationConfirmed((prev) => ({
      ...prev,
      [subId]: true,
    }));

    toast.success(`${neighbour.name} selected`);

    setNeighbourFlow(null);
  };

  const cancelNeighbourAllocation = (subId) => {
    clearNeighbourChanges(subId);

    setServiceActions((prev) => ({
      ...prev,
      [subId]: undefined,
    }));

    setNeighbourFlow(null);

    toast.info('Neighbour changes cleared');
  };

  const datedServices = [...oosPickedDates]
    .sort()
    .flatMap((date) => {
      const day = new Date(date + 'T00:00:00').toLocaleDateString(
        'en-US',
        { weekday: 'short' }
      );

      return mySubscriptions.flatMap((sub) => {
        if (
          sub.status !== 'Active' ||
          (sub.startDate && sub.startDate > date)
        ) {
          return [];
        }

        const group = sub.groups?.find((item) =>
          item.days.includes(day)
        );

        if (
          sub.groups?.length
            ? !group
            : !expandDays(sub.schedule).includes(day)
        ) {
          return [];
        }

        return [
          {
            ...sub,
            id: sub.id + ':' + date,
            subscriptionId: sub.id,
            date,
            visitTime: group ? time12(group.from) : sub.visitTime,
            visitEndTime: group
              ? time12(group.to)
              : sub.visitEndTime,
          },
        ];
      });
    });

  const alternateServices = datedServices.filter(
    (s) => serviceActions[s.id] === 'alternate'
  );

  const handleSubmit = () => {
    if (oosPickedDates.length === 0) return;

    const unassigned = alternateServices.find(
      (s) => !allocationConfirmed[s.id]
    );

    if (unassigned) {
      toast.error(
        `Choose and confirm a neighbour for ${unassigned.serviceType}`
      );
      return;
    }

    confirmOos();
  };

  const confirmOos = async () => {
    const decisions = datedServices
      .filter(
        (s) =>
          serviceActions[s.id] === 'skip' ||
          serviceActions[s.id] === 'alternate'
      )
      .map((s) => {
        const action = serviceActions[s.id];

        const selectedIds =
          action === 'alternate'
            ? serviceNeighbours[s.id] ?? []
            : [];

        const selectedNeighbours = selectedIds
          .map((id) => neighbours.find((n) => n.id === id))
          .filter((item) => Boolean(item));

        return {
          subscriptionId: s.subscriptionId,
          date: s.date,
          coverageStatus:
            action === 'alternate' ? 'PENDING' : null,
          serviceType: s.serviceType,
          visitorName: s.visitorName,
          action,
          neighbourId: selectedNeighbours[0]?.id ?? null,
          neighbourName:
            selectedNeighbours.map((nb) => nb.name).join(', ') || null,
          neighbourPhone:
            selectedNeighbours.map((nb) => nb.phone).join(', ') || null,
          neighbourAddress:
            selectedNeighbours[0]?.address ?? null,
          neighbourCoordinates:
            selectedNeighbours[0]?.coordinates ?? null,
        };
      });

    try {
      if (onSaveOutOfStation) {
        await onSaveOutOfStation(oosPickedDates, decisions);
      }

      onOutOfStationChange?.({
        active: true,
        selectedDates: oosPickedDates,
        serviceDecisions: decisions,
      });

      setOosStep('oos-success');

      toast.success('Out of Station database mein save ho gaya');
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Out of Station save nahi ho saka'
      );
    }
  };

  const handleDone = () => {
    setOosStep('idle');
    setOosPickedDates([]);
    setServiceActions({});
    setServiceNeighbours({});
    setAllocationConfirmed({});
  };

  const handleCancelOos = async () => {
    try {
      if (onCancelOutOfStation) {
        await onCancelOutOfStation();
      }

      onOutOfStationChange?.({
        active: false,
        selectedDates: [],
        serviceDecisions: [],
      });

      toast.success('Out of Station cancelled. Services resumed.');
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Cancel nahi ho saka'
      );
    }
  };

  // ─── CALENDAR SCREEN ──────────────────────────────────────────────
  if (oosStep === 'calendar') {
    const calendarCells = buildCalendarCells();

    const anyActionSet = datedServices.some(
      (s) => serviceActions[s.id]
    );

    return (
      <div className="h-full bg-slate-50 flex flex-col">
        {/* Header */}
        <div className="p-4 bg-white border-b border-slate-100 flex items-center gap-3 shadow-sm flex-shrink-0">
          <button
            onClick={() => {
              setOosStep('idle');
              setOosPickedDates([]);
              setServiceActions({});
              setServiceNeighbours({});
              setAllocationConfirmed({});
            }}
            className="p-2 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-slate-600" />
          </button>

          <h1 className="text-lg font-bold text-slate-900">
            Out of Station
          </h1>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Calendar card */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3">
            <div className="flex items-center justify-between mb-2">
              <button
                onClick={prevCalMonth}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-slate-500" />
              </button>

              <span className="font-bold text-slate-900">
                {MONTH_NAMES[calMonth]} {calYear}
              </span>

              <button
                onClick={nextCalMonth}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors"
              >
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-1">
              {DAY_LABELS.map((l, i) => (
                <div
                  key={i}
                  className="text-center text-[10px] font-bold text-slate-400 py-1"
                >
                  {l}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, i) => {
                if (!cell.day) {
                  return <div key={`e-${i}`} />;
                }

                const isPast = cell.dateStr < todayStr;
                const isToday = cell.dateStr === todayStr;
                const isSelected = oosPickedDates.includes(cell.dateStr);

                let cls =
                  'h-8 flex items-center justify-center rounded-lg text-xs font-medium transition-all select-none ';

                if (isPast) {
                  cls += 'text-slate-300 cursor-default';
                } else if (isSelected) {
                  cls += 'bg-red-500 text-white font-bold shadow-sm cursor-pointer';
                } else if (isToday) {
                  cls += 'bg-blue-50 text-blue-700 ring-2 ring-blue-400 ring-offset-1 font-bold cursor-pointer';
                } else {
                  cls += 'text-slate-700 hover:bg-red-50 hover:text-red-700 cursor-pointer';
                }

                return (
                  <div
                    key={cell.dateStr}
                    className={cls}
                    onClick={() =>
                      !isPast && toggleDate(cell.dateStr)
                    }
                  >
                    {cell.day}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 px-1 flex-wrap">
            <div className="flex items-center gap-1.5">
              <div className="w-3.5 h-3.5 rounded-full bg-red-500" />
              <span className="text-xs text-slate-500">Selected</span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="w-3.5 h-3.5 rounded-full bg-blue-100 ring-2 ring-blue-400" />
              <span className="text-xs text-slate-500">Today</span>
            </div>
          </div>

          {/* Selected date chips */}
          {oosPickedDates.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-50 rounded-2xl border border-red-200 p-3.5"
            >
              <p className="text-xs font-bold text-red-700 mb-2">
                Selected: {oosPickedDates.length}{' '}
                {oosPickedDates.length === 1 ? 'day' : 'days'}
              </p>

              <div className="flex flex-wrap gap-1.5">
                {[...oosPickedDates].sort().map((d) => (
                  <span
                    key={d}
                    onClick={() => toggleDate(d)}
                    className="px-2.5 py-1 bg-red-500 text-white text-xs font-semibold rounded-lg cursor-pointer flex items-center gap-1.5 select-none"
                  >
                    {new Date(d + 'T00:00:00').toLocaleDateString(
                      'en-PK',
                      { day: 'numeric', month: 'short' }
                    )}
                    <X className="w-3 h-3 opacity-80" />
                  </span>
                ))}
              </div>
            </motion.div>
          )}

          {/* Services table */}
          {oosPickedDates.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden"
            >
              <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Choose what happens to each service
                </p>

                <p className="mt-0.5 text-[11px] text-slate-400">
                  Choose Self, Don&apos;t take, or Neighbour from the dropdown.
                </p>
              </div>

              {datedServices.length === 0 && (
                <p className="px-4 py-3 text-sm text-slate-500">
                  No services on the selected dates.
                </p>
              )}

              <div className="divide-y divide-slate-100">
                {datedServices.map((sub) => {
                  const action = serviceActions[sub.id];

                  return (
                    <div key={sub.id} className="px-4 py-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Initials
                          name={sub.visitorName}
                          className="w-10 h-10 rounded-xl flex-shrink-0 text-sm"
                        />

                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 leading-tight truncate">
                            {sub.serviceType}
                          </p>

                          <p className="text-[11px] text-slate-500">
                            {sub.visitorName} &middot; {sub.date} &middot;{' '}
                            {sub.visitTime} &ndash; {sub.visitEndTime}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3">
                        <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          Delivery option
                        </label>

                        <select
                          value={action ?? ''}
                          onChange={(event) => {
                            const value = event.target.value;

                            if (value === 'alternate') {
                              startNeighbourFlow(sub.id);
                            } else {
                              setAction(sub.id, value);
                            }
                          }}
                          className={`w-full rounded-xl border px-3 py-3 text-sm font-bold outline-none transition-all focus:ring-2 ${
                            action === 'self'
                              ? 'border-green-300 bg-green-50 text-green-800 focus:ring-green-200'
                              : action === 'skip'
                                ? 'border-red-300 bg-red-50 text-red-800 focus:ring-red-200'
                                : action === 'alternate'
                                  ? 'border-blue-300 bg-blue-50 text-blue-800 focus:ring-blue-200'
                                  : 'border-slate-200 bg-white text-slate-600 focus:ring-blue-200'
                          }`}
                        >
                          <option value="" disabled>
                            Choose an option
                          </option>

                          <option value="self">
                            Self — keep at my address
                          </option>

                          <option value="skip">
                            Don&apos;t take — pause delivery
                          </option>

                          <option value="alternate">
                            Neighbour — redirect delivery
                          </option>
                        </select>
                      </div>

                      {action === 'self' && (
                        <p className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-[11px] font-medium text-green-700">
                          Keep the service at your own address.
                        </p>
                      )}

                      {action === 'skip' && (
                        <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                          Do not deliver this service on the selected days.
                        </p>
                      )}

                      {action === 'alternate' &&
                        allocationConfirmed[sub.id] && (
                          <button
                            type="button"
                            onClick={() =>
                              setNeighbourFlow({
                                subId: sub.id,
                                step: 'select',
                              })
                            }
                            className="mt-2 flex w-full items-center justify-between rounded-xl bg-blue-50 px-3 py-2.5 text-left"
                          >
                            <span>
                              <span className="block text-[11px] font-bold text-blue-800">
                                Neighbour selected
                              </span>

                              <span className="block text-[10px] text-blue-600">
                                {
                                  neighbours.find(
                                    (nb) =>
                                      nb.id ===
                                      serviceNeighbours[sub.id]?.[0]
                                  )?.name
                                }
                              </span>
                            </span>

                            <span className="text-[11px] font-bold text-blue-700">
                              Edit
                            </span>
                          </button>
                        )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </div>

        {/* Submit button */}
        {oosPickedDates.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-white border-t border-slate-100 shadow-lg flex-shrink-0 space-y-2"
          >
            {anyActionSet && (
              <p className="text-xs text-center text-slate-500">
                {datedServices.filter(
                  (s) => serviceActions[s.id] === 'self'
                ).length}{' '}
                self ·{' '}
                {datedServices.filter(
                  (s) => serviceActions[s.id] === 'skip'
                ).length}{' '}
                skipped · {alternateServices.length} with neighbour
              </p>
            )}

            <Button
              onClick={handleSubmit}
              className="w-full h-12 text-base bg-red-600 hover:bg-red-700"
            >
              Submit
            </Button>
          </motion.div>
        )}

        {/* Choose a neighbour popup */}
        {neighbourFlow &&
          (() => {
            const subId = neighbourFlow.subId;

            const chosen = neighbours.find(
              (nb) => nb.id === serviceNeighbours[subId]?.[0]
            );

            const initials = (name) =>
              name
                .split(' ')
                .map((word) => word[0])
                .slice(0, 2)
                .join('');

            return (
              <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]">
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="max-h-[88vh] w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <div>
                      <p className="text-base font-bold text-slate-900">
                        {neighbourFlow.step === 'select'
                          ? 'Choose a neighbour'
                          : 'Confirm delivery'}
                      </p>

                      <p className="mt-0.5 text-xs text-slate-500">
                        {neighbourFlow.step === 'select'
                          ? 'Select who should receive this delivery'
                          : `The full delivery will go to ${
                              chosen?.name ?? 'your neighbour'
                            }`}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => cancelNeighbourAllocation(subId)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100"
                    >
                      <X className="h-4 w-4 text-slate-600" />
                    </button>
                  </div>

                  <div className="max-h-[calc(88vh-80px)] overflow-y-auto p-4">
                    {neighbourFlow.step === 'select' &&
                      (neighbours.length === 0 ? (
                        <div className="rounded-2xl border-2 border-dashed border-slate-200 py-8 text-center">
                          <p className="text-sm font-bold text-slate-700">
                            No neighbours added yet
                          </p>

                          <p className="mx-auto mt-1 max-w-[260px] text-xs text-slate-400">
                            Add a trusted neighbour from your nearby residents.
                          </p>

                          {/* NEW: Add Neighbour button */}
                          <button
                            type="button"
                            onClick={() =>
                              router.push('/resident/neighbours')
                            }
                            className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
                          >
                            + Add Neighbour
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {neighbours.map((nb) => (
                            <button
                              key={nb.id}
                              type="button"
                              onClick={() =>
                                selectNeighbour(subId, nb.id)
                              }
                              className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 p-3 text-left hover:border-blue-300 hover:bg-blue-50"
                            >
                              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-blue-100 text-xs font-bold text-blue-700">
                                {initials(nb.name)}
                              </span>

                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-bold text-slate-900">
                                  {nb.name}
                                </span>

                                <span className="block truncate text-xs text-slate-500">
                                  {nb.location} · {nb.address}
                                </span>
                              </span>

                              <ChevronRight className="h-4 w-4 text-slate-400" />
                            </button>
                          ))}
                        </div>
                      ))}

                    {neighbourFlow.step === 'confirm' && chosen && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-3 rounded-2xl bg-blue-50 p-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-xs font-bold text-blue-700">
                            {initials(chosen.name)}
                          </span>

                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">
                              {chosen.name}
                            </p>

                            <p className="truncate text-xs text-slate-500">
                              {chosen.address}
                            </p>
                          </div>
                        </div>

                        <p className="rounded-xl bg-green-50 px-3 py-2.5 text-[11px] leading-relaxed text-green-700">
                          Your service provider will deliver everything to this neighbour on the selected days.
                        </p>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setNeighbourFlow({
                                subId,
                                step: 'select',
                              })
                            }
                            className="rounded-xl border border-slate-200 py-3 text-xs font-bold text-slate-600"
                          >
                            Change neighbour
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              submitNeighbourRequest(subId)
                            }
                            className="rounded-xl bg-blue-600 py-3 text-xs font-bold text-white"
                          >
                            Confirm neighbour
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

  // ─── SUCCESS SCREEN ───────────────────────────────────────────────
  if (oosStep === 'oos-success') {
    const selfList = datedServices.filter(
      (s) => serviceActions[s.id] === 'self'
    );

    const skipList = datedServices.filter(
      (s) => serviceActions[s.id] === 'skip'
    );

    const altList = datedServices.filter(
      (s) => serviceActions[s.id] === 'alternate'
    );

    return (
      <div className="h-full bg-slate-50 flex flex-col">
        <div className="p-4 bg-white border-b border-slate-100 flex items-center gap-3 shadow-sm flex-shrink-0">
          <div className="w-9 h-9 bg-green-100 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-green-600" />
          </div>

          <h1 className="text-lg font-bold text-slate-900">
            Out of Station Set
          </h1>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-col items-center pt-6 pb-4"
          >
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-3">
              <CheckCircle2 className="w-10 h-10 text-green-600" />
            </div>

            <h2 className="text-xl font-bold text-slate-900 mb-1">
              All Done!
            </h2>

            <p className="text-sm text-slate-500 text-center max-w-xs">
              Your out of station settings have been saved.
            </p>
          </motion.div>

          {/* Dates */}
          <div className="bg-red-50 rounded-2xl border border-red-200 p-4">
            <p className="text-xs font-bold text-red-700 mb-1">
              Out of Station Days
            </p>

            <p className="text-sm font-semibold text-red-900">
              {formatOosDates(oosPickedDates)}
            </p>
          </div>

          {/* Self services */}
          {selfList.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 bg-green-50 border-b border-green-100">
                <p className="text-xs font-bold text-green-700 uppercase tracking-wide">
                  Keep at my address
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                {selfList.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <Initials
                      name={s.visitorName}
                      className="w-8 h-8 rounded-full text-xs"
                    />

                    <div>
                      <p className="font-semibold text-slate-800 text-sm">
                        {s.serviceType}
                      </p>

                      <p className="text-xs text-slate-500">
                        {s.visitorName}
                      </p>
                    </div>

                    <Badge className="ml-auto bg-green-50 text-green-700 border-0 text-xs">
                      Self
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Skipped services */}
          {skipList.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                  Paused Services
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                {skipList.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <Initials
                      name={s.visitorName}
                      className="w-8 h-8 rounded-full text-xs"
                    />

                    <div>
                      <p className="font-semibold text-slate-800 text-sm">
                        {s.serviceType}
                      </p>

                      <p className="text-xs text-slate-500">
                        {s.visitorName}
                      </p>
                    </div>

                    <Badge className="ml-auto bg-red-50 text-red-600 border-0 text-xs">
                      Paused
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Neighbour services */}
          {altList.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                  Neighbour requests sent
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                {altList.map((s) => {
                  const selectedIds = serviceNeighbours[s.id] ?? [];

                  return (
                    <div key={s.id} className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Initials
                          name={s.visitorName}
                          className="w-8 h-8 rounded-full text-xs"
                        />

                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-slate-800 text-sm">
                            {s.serviceType}
                          </p>

                          <p className="text-xs text-slate-500">
                            {s.visitorName}
                          </p>
                        </div>

                        <Badge className="bg-blue-50 text-blue-600 border-0 text-xs flex-shrink-0">
                          Neighbour
                        </Badge>
                      </div>

                      <div className="mt-3 space-y-2">
                        {selectedIds.map((id) => {
                          const nb = neighbours.find(
                            (item) => item.id === id
                          );

                          if (!nb) return null;

                          return (
                            <div
                              key={id}
                              className="rounded-xl bg-blue-50 p-2.5"
                            >
                              <p className="text-xs font-bold text-blue-800">
                                {nb.name}
                              </p>

                              <p className="mt-1 text-[11px] text-blue-600">
                                {nb.address}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {selfList.length === 0 &&
            skipList.length === 0 &&
            altList.length === 0 && (
              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />

                <p className="text-xs text-amber-700 font-medium">
                  No services were skipped or redirected to a neighbour — all services will run as normal.
                </p>
              </div>
            )}
        </div>

        <div className="p-4 bg-white border-t border-slate-100 shadow-lg flex-shrink-0 space-y-2">
          {onAddAlternate && (
            <Button
              onClick={onAddAlternate}
              className="w-full h-11 text-sm bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center gap-2"
            >
              <ArrowRight className="w-4 h-4" />
              Add Neighbour
            </Button>
          )}

          <Button
            onClick={handleDone}
            className="w-full h-12 text-base bg-green-600 hover:bg-green-700"
          >
            Done
          </Button>
        </div>
      </div>
    );
  }

  // ─── NORMAL SCHEDULE VIEW ─────────────────────────────────────────
  return (
    <div className="p-6 space-y-6 pb-24">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          My Schedule
        </h1>

        <p className="text-slate-500 text-sm">
          Out of station and your week · build 2026-11-23
        </p>
      </div>

      {/* OOS banner or button */}
      {outOfStation?.active ? (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border-2 border-red-200 bg-red-50 p-4"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />

              <span className="font-bold text-red-700 text-sm">
                Out of Station Active
              </span>
            </div>

            <button
              onClick={handleCancelOos}
              className="text-xs text-red-500 underline font-medium"
            >
              Cancel
            </button>
          </div>

          <p className="text-xs text-red-600 mb-3">
            {formatOosDates(outOfStation.selectedDates)}
          </p>

          {outOfStation.serviceDecisions.length === 0 ? (
            <div className="p-2.5 bg-white rounded-xl border border-red-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />

              <p className="text-xs text-amber-700 font-medium">
                All services running normally — no actions set.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {outOfStation.serviceDecisions.map((d) => (
                <div
                  key={d.subscriptionId + ':' + d.date}
                  className="flex items-center gap-2.5 p-2.5 bg-white rounded-xl border border-red-100"
                >
                  <Initials
                    name={d.visitorName}
                    className="w-7 h-7 rounded-full flex-shrink-0 text-[10px]"
                  />

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {d.serviceType}
                    </p>

                    {d.action === 'alternate' && d.neighbourName ? (
                      <p className="text-[11px] text-blue-600 flex items-center gap-1">
                        <ArrowRight className="w-3 h-3" />
                        {d.neighbourName}
                      </p>
                    ) : (
                      <p className="text-[11px] text-red-600">
                        Paused
                      </p>
                    )}
                  </div>

                  <Badge
                    className={`text-[10px] border-0 flex-shrink-0 ${
                      d.action === 'alternate'
                        ? 'bg-blue-50 text-blue-600'
                        : 'bg-red-50 text-red-600'
                    }`}
                  >
                    {d.action === 'alternate'
                      ? (d.coverageStatus || 'Pending').toLowerCase()
                      : 'Paused'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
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
            <p className="text-sm font-semibold text-slate-800">
              Out of Station
            </p>

            <p className="text-xs text-slate-500">
              Select days and manage your services
            </p>
          </div>

          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
      )}

      <MonthServices
        viewer="resident"
        subscriptions={mySubscriptions}
        deliveries={deliveries}
        assignments={assignments}
        onOpen={onViewSubscription}
        badges={Object.fromEntries(
          (outOfStation?.active
            ? outOfStation.serviceDecisions
            : []
          )
            .filter(
              (d) =>
                d.action === 'skip' ||
                d.coverageStatus === 'ACCEPTED'
            )
            .map((d) => [
              d.subscriptionId + ':' + d.date,
              d.action === 'alternate'
                ? `Coverage ${(d.coverageStatus || 'PENDING').toLowerCase()}`
                : 'Paused - out of station',
            ])
        )}
      />
    </div>
  );
};
