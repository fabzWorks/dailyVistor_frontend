'use client';

import React, { useState } from 'react';
import { Clock, MapPin, User } from 'lucide-react';

import { expandDays, WEEK_DAYS } from '@/utils/communityMappers';
import { compareResidentDeliveryProgress, deliveryDateKey, deliveryPhase, minutesOf } from '@/utils/deliveryTime';
import { CoverageRequestCard } from '@/components/shared/CoverageRequestCard';
import { Calendar } from '@/components/ui/calendar';

const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' });

function ScheduleDay({ date, activeModifiers }) {
  return (
    <>
      <span aria-hidden="true">{date.getDate()}</span>
      <span className="sr-only">
        {dateLabel.format(date)}{activeModifiers.hasServices && ', services scheduled'}
      </span>
    </>
  );
}

const pad = (n) => String(n).padStart(2, '0');

/** "06:00" / "06:00:00" / "6:00 AM" -> "06:00 AM" */
function to12(value) {
  if (/am|pm/i.test(value)) return value.toUpperCase();
  const m = value.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return value;
  const h = Number(m[1]);
  return `${pad(h % 12 || 12)}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
}

export const MonthServices = ({ subscriptions, viewer, badges = {}, assignments = [], deliveryRedirects = [], deliveries = [], onOpen }) => {
  const today = new Date();
  const [selected, setSelected] = useState(() => new Date());
  const selectedKey = deliveryDateKey(selected);
  const todayKey = deliveryDateKey(today);

  const scheduledServices = subscriptions.filter((sub) => sub.status === 'Active').flatMap((sub) => {
    const groups = sub.groups?.length ? sub.groups : [
      { days: expandDays(sub.schedule), from: sub.visitTime, to: sub.visitEndTime, items: [] },
    ];
    return groups.map((group) => ({ sub, group }));
  });
  const occursOn = ({ sub, group }, date) =>
    group.days.includes(WEEK_DAYS[(date.getDay() + 6) % 7]) &&
    (!sub.startDate || sub.startDate <= deliveryDateKey(date));
  const assignmentDate = (assignment) => String(assignment.serviceDate).slice(0, 10);
  const assignedDates = new Set(assignments.map(assignmentDate));
  const hasServices = (date) =>
    assignedDates.has(deliveryDateKey(date)) || scheduledServices.some((service) => occursOn(service, date));
  const selectMonth = (month) => {
    const isCurrentMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
    setSelected(isCurrentMonth ? today : month);
  };

  const liveProgress = new Map();
  if (viewer === 'resident' && selectedKey === todayKey) {
    for (const delivery of deliveries) {
      liveProgress.set(String(delivery.subscriptionId), { phase: deliveryPhase(delivery, today), arrivedAt: delivery.arrivedAt });
    }
  }
  const list = scheduledServices.filter((service) => occursOn(service, selected))
    .sort((a, b) =>
      compareResidentDeliveryProgress(liveProgress.get(String(a.sub.id)) ?? {}, liveProgress.get(String(b.sub.id)) ?? {}) ||
      minutesOf(a.group.from) - minutesOf(b.group.from));
  const cancellations = subscriptions.filter((sub) => sub.cancellationRequestedAt && sub.status !== 'Completed');
  const selectedAssignments = assignments.filter((assignment) => assignmentDate(assignment) === selectedKey);
  const redirects = new Map();
  for (const redirect of deliveryRedirects) {
    if (String(redirect.serviceDate).slice(0, 10) !== selectedKey) continue;
    const key = String(redirect.subscriptionId);
    if (!redirects.has(key) || redirects.get(key).decisionId < redirect.decisionId) redirects.set(key, redirect);
  }

  return (
    <div className="space-y-3">
      <section aria-label="Monthly schedule" className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">Monthly Schedule</h2>
          {selectedKey !== todayKey && (
            <button
              type="button"
              onClick={() => setSelected(today)}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
            >
              Today
            </button>
          )}
        </div>
        <Calendar
          mode="single"
          required
          month={selected}
          selected={selected}
          onSelect={setSelected}
          onMonthChange={selectMonth}
          weekStartsOn={1}
          showOutsideDays={false}
          modifiers={{ hasServices }}
          modifiersClassNames={{
            hasServices: 'after:absolute after:bottom-1 after:left-1/2 after:size-1.5 after:-translate-x-1/2 after:rounded-full after:bg-current',
          }}
          components={{ DayContent: ScheduleDay }}
          className="p-0"
          classNames={{
            month: 'w-full space-y-3',
            caption_label: 'text-sm font-bold text-slate-800',
            table: 'block w-full [&>thead]:block [&>tbody]:block',
            head_row: 'grid grid-cols-7 gap-1',
            head_cell: 'text-center text-xs font-semibold text-slate-500',
            row: 'mt-1 grid grid-cols-7 gap-1',
            cell: 'min-w-0 p-0 text-center',
            day: 'relative h-10 w-full rounded-lg pb-1 text-sm font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-700 focus-visible:outline-2 focus-visible:outline-teal-600',
            day_today: 'bg-teal-50 text-teal-700',
            day_selected: 'bg-teal-600 text-white! shadow-sm hover:bg-teal-700',
          }}
        />
      </section>

      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <h3 aria-live="polite" className="mb-3 text-sm font-bold text-slate-900">
          {dateLabel.format(selected)}
          {selectedKey === todayKey && (
            <span className="ml-2 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700">Today</span>
          )}
        </h3>

        {selectedAssignments.length > 0 && (
          <div className="mb-3 space-y-2.5">
            {selectedAssignments.map((assignment) => <CoverageRequestCard key={assignment.decisionId} request={assignment} assigned />)}
          </div>
        )}
        {list.length === 0 && selectedAssignments.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No services scheduled for this date.</p>
        ) : (
          <div className="space-y-2.5">
            {list.map(({ sub, group }, i) => {
              const redirect = viewer === 'provider' ? redirects.get(String(sub.id)) : undefined;
              const name = viewer === 'provider' ? sub.residentName : sub.visitorName;
              const address = viewer === 'provider' ? (redirect ? redirect.recipientAddress : sub.residentAddress) : sub.providerAddress;
              const badge = badges[sub.id + ':' + selectedKey] ?? badges[sub.id];
              return (
                <div
                  key={`${sub.id}-${i}`}
                  onClick={() => onOpen?.(sub)}
                  className={`rounded-xl border border-slate-100 p-3 ${onOpen ? 'cursor-pointer hover:border-teal-200' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{sub.serviceType}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-600">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        {name}
                      </p>
                    </div>
                    <span className="flex flex-shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-700">
                      <Clock className="h-3 w-3" />
                      {to12(group.from)} – {to12(group.to)}
                    </span>
                  </div>
                  {redirect && (
                    <p className="mt-1.5 text-xs font-semibold text-teal-700">
                      Delivery redirected to {redirect.recipientName}
                    </p>
                  )}
                  {address && (
                    <p className="mt-1.5 flex items-start gap-1 text-xs text-slate-500">
                      <MapPin className="mt-0.5 h-3 w-3 flex-shrink-0" />
                      {address}
                    </p>
                  )}
                  {group.items.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {group.items.map((it) => (
                        <span
                          key={it.productName}
                          className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                        >
                          {it.productName} × {it.quantity}
                        </span>
                      ))}
                    </div>
                  )}
                  {badge && (
                    <p className="mt-2 inline-block rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600">{badge}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {cancellations.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-slate-100 bg-white p-4">
          <h3 className="font-semibold text-slate-900">Cancellations</h3>
          {cancellations.map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => onOpen?.(sub)}
              className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-left hover:border-teal-200"
            >
              <span className="text-sm font-semibold text-slate-900">
                {sub.serviceType} · {viewer === 'provider' ? sub.residentName : sub.visitorName}
              </span>
              <span className="text-xs text-slate-600">Awaiting payment clearance</span>
            </button>
          ))}
        </section>
      )}
    </div>
  );
};
