import { useEffect, useState } from 'react';

import { expandDays } from '../../../../lib/communityMappers';
import { compareResidentDeliveryProgress, deliveryDateKey, deliveryPhase, time12 } from '../../../../lib/deliveryTime';
import { projectNow } from '../../../../lib/projectClock';
import { acceptedChangesOn, serviceDayGroup } from '../../../../lib/serviceDayChanges';
import axios from '../../../../lib/axios';
import { deliveryRows } from '../../../../lib/communityMappers';
import './ResidentHomeDays.css';

const DAYS_STARTING_MONDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getWeekDates(monday) {
  const dates = [];
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + dayIndex);
    dates.push(date);
  }
  return dates;
}

function getScheduledDays(subscription) {
  if (!subscription.groups || subscription.groups.length === 0) {
    return expandDays(subscription.schedule);
  }

  const days = [];
  for (const group of subscription.groups) {
    for (const day of group.days) {
      days.push(day);
    }
  }
  return days;
}

function getStartTimeOnDate(date, timeText) {
  const match = timeText.match(/(\d+):(\d+)\s*(AM|PM)?/i);
  const startTime = new Date(date);
  if (!match) {
    startTime.setHours(0, 0, 0, 0);
    return startTime;
  }

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3]?.toUpperCase();
  if (period === 'PM' && hours !== 12) {
    hours += 12;
  } else if (period === 'AM' && hours === 12) {
    hours = 0;
  }
  startTime.setHours(hours, minutes, 0, 0);
  return startTime;
}

export function useResidentHomeDays({ residentId, subscriptions, deliveries, serviceDayChanges }) {
  const activeSubscriptions = [];
  for (const subscription of subscriptions) {
    if (subscription.status === 'Active') {
      activeSubscriptions.push(subscription);
    }
  }

  const now = projectNow();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const todayIndex = (todayStart.getDay() + 6) % 7;
  const monday = new Date(todayStart);
  monday.setDate(todayStart.getDate() - todayIndex);
  const weekDays = getWeekDates(monday);

  const [pickedIndex, setSelectedIndex] = useState(null);
  const selectedIndex = pickedIndex ?? todayIndex;
  const selectedDate = weekDays[selectedIndex];
  const selectedDateKey = deliveryDateKey(selectedDate);
  const selectedDay = DAYS_STARTING_MONDAY[selectedIndex];
  const isToday = selectedDate.getTime() === todayStart.getTime();
  const isPast = selectedDate.getTime() < todayStart.getTime();
  const selectedDateText = selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  const [pastRecords, setPastRecords] = useState({});
  useEffect(function loadPastDeliveries() {
    if (!residentId) {
      return;
    }

    let stopped = false;

    async function loadDeliveriesForDay(date) {
      try {
        const dateKey = deliveryDateKey(date);
        const records = await axios.get(`/attendance/resident/${residentId}`, { params: { date: dateKey } }).then(deliveryRows);
        if (!stopped) {
          setPastRecords(function saveDay(previousRecords) {
            return { ...previousRecords, [dateKey]: records };
          });
        }
      } catch {
      }
    }

    for (const date of weekDays) {
      if (date.getTime() < todayStart.getTime()) {
        loadDeliveriesForDay(date);
      }
    }

    return function stopLoadingPastDeliveries() {
      stopped = true;
    };
  }, [residentId, deliveryDateKey(monday), deliveries.length]);

  const changesOnDate = acceptedChangesOn(serviceDayChanges, selectedDateKey);
  function getScheduleForDay(subscription) {
    const change = changesOnDate.get(String(subscription.id));
    if (change) {
      return serviceDayGroup(change);
    }
    for (const group of subscription.groups ?? []) {
      if (group.days.includes(selectedDay)) {
        return group;
      }
    }
  }

  let records = [];
  if (isToday) {
    records = deliveries;
  } else if (isPast) {
    records = pastRecords[selectedDateKey];
  }

  const recordsBySubscription = new Map();
  for (const record of records ?? []) {
    recordsBySubscription.set(String(record.subscriptionId), record);
  }

  function getDeliveryStatus(subscription, delivery, schedule) {
    if (!records) {
      return 'LOADING';
    }
    return deliveryPhase({
      ...delivery,
      attendanceDate: selectedDateKey,
      visitTime: delivery?.visitTime ?? schedule?.from ?? subscription.visitTime,
      visitEndTime: delivery?.visitEndTime ?? schedule?.to ?? subscription.visitEndTime,
    }, now).toUpperCase();
  }

  const visibleDeliveries = [];
  for (const subscription of activeSubscriptions) {
    const days = getScheduledDays(subscription);
    const isScheduledDay = days.length === 0 || days.includes(selectedDay);
    const hasStarted = !subscription.startDate || subscription.startDate <= selectedDateKey;
    const hasApprovedChange = changesOnDate.has(String(subscription.id));
    if (hasApprovedChange || (isScheduledDay && hasStarted)) {
      const record = recordsBySubscription.get(subscription.id);
      const schedule = getScheduleForDay(subscription);
      const visit = getDeliveryStatus(subscription, record, schedule);
      const windowStart = getStartTimeOnDate(selectedDate, schedule?.from ?? subscription.visitTime);
      visibleDeliveries.push({ ...subscription, visit, record, windowStart });
    }
  }

  visibleDeliveries.sort(function compareDeliveries(first, second) {
    const progressOrder = compareResidentDeliveryProgress(
      { phase: first.visit, arrivedAt: first.record?.arrivedAt },
      { phase: second.visit, arrivedAt: second.record?.arrivedAt },
    );
    if (progressOrder !== 0) {
      return progressOrder;
    }
    return first.windowStart - second.windowStart;
  });

  function getTimeRange(delivery) {
    const schedule = getScheduleForDay(delivery);
    if (schedule) {
      return `${time12(schedule.from)} - ${time12(schedule.to)}`;
    }
    return `${delivery.visitTime} - ${delivery.visitEndTime}`;
  }

  function getProductText(delivery) {
    const schedule = getScheduleForDay(delivery);
    const productLines = [];
    for (const product of schedule?.items ?? []) {
      let productText = `${product.productName} - ${product.quantity}`;
      if (product.unit) {
        productText += ' ' + product.unit;
      }
      productLines.push(productText);
    }
    if (productLines.length > 0) {
      return productLines.join(', ');
    }
    return delivery.productDetails || '';
  }

  return {
    weekDays, selectedIndex, setSelectedIndex, selectedDateKey, selectedDateText, selectedDay, isToday, isPast,
    activeSubscriptions, visibleDeliveries, getTimeRange, getProductText,
  };
}

export function ResidentHomeDays({ weekDays, selectedIndex, onSelectDay }) {
  return (
    <div className="resident-home-days-row">
      {weekDays.map((date, dayIndex) => (
        <button
          key={dayIndex}
          onClick={() => onSelectDay(dayIndex)}
          className={`resident-home-days-button ${
            selectedIndex === dayIndex ? 'resident-home-days-button-2' : 'resident-home-days-button-3'
          }`}
        >
          <span className="resident-home-days-label">{DAYS_STARTING_MONDAY[dayIndex]}</span>
          <span className="resident-home-days-label-2">{date.getDate()}</span>
        </button>
      ))}
    </div>
  );
}
