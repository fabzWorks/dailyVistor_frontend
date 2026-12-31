'use client';

import { projectNow } from '../../../lib/projectClock';
import { useState } from 'react';
import { expandDays, WEEK_DAYS } from '../../../lib/communityMappers';
import { compareResidentDeliveryProgress, deliveryDateKey, deliveryPhase, minutesOf } from '../../../lib/deliveryTime';
import { acceptedChangesOn, serviceDayDate, serviceDayGroup } from '../../../lib/serviceDayChanges';
import './MonthServices.css';
import { ScheduleCalendar } from './ScheduleCalendar';
import { ScheduledServices } from './ScheduledServices';

// Parent props come from ResidentSchedule (src/app/resident/schedule/ResidentSchedule.jsx), VisitorSchedule (src/app/visitor/components/VisitorSchedule/VisitorSchedule.jsx).
export const MonthServices = ({ subscriptions, viewer, badges = {}, assignments = [], deliveryRedirects = [], providerReplacements = [], deliveries = [], serviceDayChanges = [], extraServiceRequests = [], servicePauses = [], onOpen }) => {
  const today = projectNow();
  const [pickedDate, setSelected] = useState(null);
  const selected = pickedDate ?? today;
  const selectedKey = deliveryDateKey(selected);
  const todayKey = deliveryDateKey(today);

  const activeSubscriptions = subscriptions.filter((sub) => sub.status === 'Active');
  const activeIds = new Set(activeSubscriptions.map((sub) => String(sub.id)));
  const changesForDay = acceptedChangesOn(serviceDayChanges, selectedKey);
  const acceptedExtraRequests = extraServiceRequests.filter((request) =>
    request.status === 'ACCEPTED' && String(request.serviceDate).slice(0, 10) === selectedKey);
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
      <ScheduleCalendar
        selected={selected}
        selectedKey={selectedKey}
        todayKey={todayKey}
        setSelected={setSelected}
        selectMonth={selectMonth}
        hasServices={hasServices}
      />
      <ScheduledServices
        selected={selected}
        selectedKey={selectedKey}
        todayKey={todayKey}
        selectedAssignments={selectedAssignments}
        list={list}
        extraServiceRequests={acceptedExtraRequests}
        pausedSubscriptions={pausedSubscriptions}
        redirects={redirects}
        viewer={viewer}
        badges={badges}
        onOpen={onOpen}
        cancellations={cancellations}
      />
    </div>
  );
};
