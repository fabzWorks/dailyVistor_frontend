'use client';

import { projectNow } from '../../../lib/projectClock';
import { useState } from 'react';
import { Clock, MapPin, User } from 'lucide-react';

import { expandDays, WEEK_DAYS } from '../../../lib/communityMappers';
import { compareResidentDeliveryProgress, deliveryDateKey, deliveryPhase, minutesOf, time12 } from '../../../lib/deliveryTime';
import { CoverageRequestCard } from '../CoverageRequestCard/CoverageRequestCard';
import { Calendar } from '../calendar/calendar';
import { acceptedChangesOn, serviceDayDate, serviceDayGroup } from '../../../lib/serviceDayChanges';
import './MonthServices.css';

const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' });

function ScheduleDay({ date, activeModifiers }) {
  return (
    <>
      <span aria-hidden="true">{date.getDate()}</span>
      <span className="month-services-label">
        {dateLabel.format(date)}{activeModifiers.hasServices && ', services scheduled'}
      </span>
    </>
  );
}

export const MonthServices = ({ subscriptions, viewer, badges = {}, assignments = [], deliveryRedirects = [], providerReplacements = [], deliveries = [], serviceDayChanges = [], servicePauses = [], onOpen }) => {
  const today = projectNow();
  const [pickedDate, setSelected] = useState(null);
  const selected = pickedDate ?? today;
  const selectedKey = deliveryDateKey(selected);
  const todayKey = deliveryDateKey(today);

  const activeSubscriptions = subscriptions.filter((sub) => sub.status === 'Active');
  const activeIds = new Set(activeSubscriptions.map((sub) => String(sub.id)));
  const changesForDay = acceptedChangesOn(serviceDayChanges, selectedKey);
  const changedDates = new Set(serviceDayChanges
    .filter((change) => change.status === 'ACCEPTED' && activeIds.has(String(change.subscriptionId)))
    .map(serviceDayDate));
  const scheduledServices = activeSubscriptions.flatMap((sub) => {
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
  const scheduledCoverage = viewer === 'provider' ? deliveryRedirects : providerReplacements;
  const coverageDates = new Set(scheduledCoverage.map(assignmentDate));
  const redirects = new Map();
  for (const redirect of scheduledCoverage) {
    if (assignmentDate(redirect) !== selectedKey) continue;
    const id = String(redirect.subscriptionId);
    if (!redirects.has(id) || redirects.get(id).decisionId < redirect.decisionId) redirects.set(id, redirect);
  }
  const pausedSubscriptions = new Set(servicePauses
    .filter((pause) => assignmentDate(pause) === selectedKey)
    .map((pause) => String(pause.subscriptionId)));
  const hasServices = (date) =>
    assignedDates.has(deliveryDateKey(date)) || coverageDates.has(deliveryDateKey(date)) || changedDates.has(deliveryDateKey(date)) ||
    scheduledServices.some((service) => occursOn(service, date));
  const selectMonth = (month) => {
    const isCurrentMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
    setSelected(isCurrentMonth ? null : month);
  };

  const liveProgress = new Map();
  if (viewer === 'resident' && selectedKey === todayKey) {
    for (const delivery of deliveries) {
      liveProgress.set(String(delivery.subscriptionId), {
        phase: deliveryPhase(delivery, today),
        arrivedAt: delivery.arrivedAt,
      });
    }
  }
  const adjusted = activeSubscriptions.flatMap((sub) => {
    const change = changesForDay.get(String(sub.id));
    return change ? [{ sub, group: serviceDayGroup(change), adjusted: true }] : [];
  });
  const list = [...scheduledServices.filter((service) => !changesForDay.has(String(service.sub.id)) && occursOn(service, selected)), ...adjusted];
  const listedIds = new Set(list.map(({ sub }) => String(sub.id)));
  for (const [id, redirect] of redirects) {
    if (listedIds.has(id)) continue;
    const subscription = activeSubscriptions.find((sub) => String(sub.id) === id);
    list.push({
      sub: subscription ?? { id, serviceType: redirect.serviceName, residentName: redirect.residentName },
      group: { from: redirect.visitTime, to: redirect.visitEndTime, items: redirect.items ?? [] },
      canOpen: Boolean(subscription),
    });
  }
  list.sort((a, b) =>
    compareResidentDeliveryProgress(liveProgress.get(String(a.sub.id)) ?? {}, liveProgress.get(String(b.sub.id)) ?? {}) ||
    minutesOf(a.group.from) - minutesOf(b.group.from));
  const cancellations = subscriptions.filter((sub) => sub.cancellationRequestedAt && sub.status !== 'Completed');
  const selectedAssignments = assignments.filter((assignment) => assignmentDate(assignment) === selectedKey);

  return (
    <div className="month-services-panel">
      <section aria-label="Monthly schedule" className="month-services-monthly-schedule-section">
        <div className="month-services-row">
          <h2 className="month-services-monthly-schedule-heading">Monthly Schedule</h2>
          {selectedKey !== todayKey && (
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="month-services-button"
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
            hasServices: 'month-services-monthservices-hasservices',
          }}
          components={{ DayContent: ScheduleDay }}
          className="month-services-calendar"
          classNames={{
            month: 'month-services-size-month',
            caption_label: 'month-services-caption-label',
            table: 'month-services-size-table',
            head_row: 'month-services-head-row',
            head_cell: 'month-services-head-cell',
            row: 'month-services-row-2',
            cell: 'month-services-cell',
            day: 'month-services-size-day',
            day_today: 'month-services-day-today',
            day_selected: 'month-services-day-selected',
          }}
        />
      </section>

      <div className="month-services-panel-2">
        <h3 aria-live="polite" className="month-services-heading">
          {dateLabel.format(selected)}
          {selectedKey === todayKey && (
            <span className="month-services-today-label">Today</span>
          )}
        </h3>

        {selectedAssignments.length > 0 && (
          <div className="month-services-panel-3">
            {selectedAssignments.map((assignment) => <CoverageRequestCard key={assignment.decisionId} request={assignment} assigned />)}
          </div>
        )}
        {list.length === 0 && selectedAssignments.length === 0 ? (
          <p className="month-services-no-services-scheduled-for-this-date-text">No services scheduled for this date.</p>
        ) : (
          <div className="month-services-panel-4">
            {list.map(({ sub, group, adjusted, canOpen = true }, i) => {
              const paused = pausedSubscriptions.has(String(sub.id));
              const redirect = paused && viewer === 'resident' ? undefined : redirects.get(String(sub.id));
              const replacement = viewer === 'resident' ? redirect : undefined;
              const name = redirect?.recipientName ?? (viewer === 'provider' ? sub.residentName : sub.visitorName);
              const address = viewer === 'provider'
                ? (redirect ? redirect.recipientAddress || 'Delivery address unavailable' : sub.residentAddress)
                : (replacement ? null : sub.providerAddress);
              const badge = paused ? 'Paused' : badges[sub.id + ':' + selectedKey] ?? badges[sub.id];
              const openService = canOpen && onOpen ? () => onOpen(sub) : undefined;
              const cardStyle = paused ? 'month-services-cardstyle'
                : replacement ? 'month-services-cardstyle-2' : 'month-services-cardstyle-3';
              return (
                <div
                  key={`${sub.id}-${i}`}
                  onClick={openService}
                  className={`month-services-panel-5 ${cardStyle} ${openService ? 'month-services-panel-openservice' : ''}`}
                >
                  <div className="month-services-row-3">
                    <div className="month-services-panel-6">
                      <p className={`month-services-text ${paused ? 'month-services-text-paused' : replacement ? 'month-services-text-replacement' : 'month-services-text-not-replacement'}`}>{sub.serviceType}</p>
                      <p className={`month-services-text-2 ${paused ? 'month-services-text-paused-2' : 'month-services-text-not-paused'}`}>
                        <User className={`month-services-size-user ${paused ? 'month-services-user-paused' : 'month-services-user-not-paused'}`} />
                        {name}
                      </p>
                    </div>
                    <span className={`month-services-label-2 ${paused ? 'month-services-label-paused' : 'month-services-label-not-paused'}`}>
                      <Clock className="month-services-size-clock" />
                      {time12(group.from)} – {time12(group.to)}
                    </span>
                  </div>
                  {redirect && (
                    <div className="month-services-row-4">
                      <span className="month-services-label-3">
                        {replacement ? 'Alternate visitor' : 'Assigned'}
                      </span>
                      <p className="month-services-text-3">
                        {replacement ? `Covering for ${replacement.senderName}` : `Receiving for ${sub.residentName}`}
                      </p>
                    </div>
                  )}
                  {address && (
                    <p className="month-services-text-4">
                      <MapPin className="month-services-size-mappin" />
                      {address}
                    </p>
                  )}
                  {adjusted ? (
                    <div className="month-services-panel-7">
                      <p className="month-services-change-accepted-for-this-date-text">Change accepted for this date</p>
                      <ul aria-label="Approved quantities" className="month-services-approved-quantities-list">
                        {group.items.map((item) => (
                          <li key={item.productId ?? item.productName} className="month-services-item">
                            <span className="month-services-label-4">{item.productName}</span>
                            <span className="month-services-label-5">
                              {item.quantity}{item.unit ? ` ${item.unit}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : group.items.length > 0 && (
                    <div className="month-services-row-5">
                      {group.items.map((it) => (
                        <span
                          key={it.productName}
                          className="month-services-label-6"
                        >
                          {it.productName} × {it.quantity}{it.unit ? ` ${it.unit}` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                  {badge && (
                    <p className="month-services-text-5">{badge}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {cancellations.length > 0 && (
        <section className="month-services-section">
          <h3 className="month-services-cancellations-heading">Cancellations</h3>
          {cancellations.map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => onOpen?.(sub)}
              className="month-services-button-2"
            >
              <span className="month-services-label-7">
                {sub.serviceType} · {viewer === 'provider' ? sub.residentName : sub.visitorName}
              </span>
              <span className="month-services-text-3">Awaiting payment clearance</span>
            </button>
          ))}
        </section>
      )}
    </div>
  );
};
