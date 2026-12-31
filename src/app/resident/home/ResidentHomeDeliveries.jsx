import { useHolidayDates, holidayStyle } from '@/global/components/CommunityPanel/useHolidayDates';
import React, { useEffect, useState, useMemo } from 'react';
import { expandDays, deliveryRows } from '@/lib/communityMappers';
import { parseShiftDays, pick } from '@/lib/apiHelpers';
import { compareResidentDeliveryProgress, deliveryDateKey, deliveryPhase, minutesOf, time12 } from '@/lib/deliveryTime';
import { projectNow } from '@/lib/projectClock';
import { acceptedChangesOn, serviceDayGroup, serviceDayDate } from '@/lib/serviceDayChanges';
import axios from '@/lib/axios';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Initials,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  SubscriptionPayments,
} from '@/global/components';
import {
  Sparkles,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  Navigation,
  Package,
  XCircle,
  Pencil,
  Send,
  StickyNote,
  MessageSquare,
  Phone,
  ArrowLeft,
  Calendar as CalendarIcon,
  ChevronLeft,
  X as XIcon,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MOCK_ATTENDANCE } from '@/lib/mock';
import { monthlyAttendance, monthlyPayment } from '@/lib/apiHelpers';
import './ResidentHomeDeliveries.css';

export function ResidentHomeDeliveries({
  residentId, subscriptions = [], deliveries = [], serviceDayChanges = [],
  onRequestService, onViewSubscription, onDeliveryAction, onSaveNote, outOfStation,
}) {
  const [providerShifts, setProviderShifts] = useState({});
  const [, setClockTick] = useState(0);

  useEffect(() => {
    const providerIds = [...new Set(subscriptions.map((item) => String(item.visitorId ?? item.providerId ?? '')).filter(Boolean))];
    if (!providerIds.length) return;
    let stopped = false;
    Promise.all(providerIds.map(async (providerId) => {
      try {
        const rows = await axios.get(`/shift/provider/${providerId}`);
        const shifts = Array.isArray(rows) ? rows.map((row) => ({
          from: String(pick(row, 'startTime', 'StartTime', 'start_time') ?? '06:00').slice(0, 5),
          to: String(pick(row, 'endTime', 'EndTime', 'end_time') ?? '07:00').slice(0, 5),
          days: parseShiftDays(pick(row, 'days', 'Days', 'day')),
        })) : [];
        return [providerId, shifts];
      } catch {
        return [providerId, []];
      }
    })).then((results) => {
      if (!stopped) setProviderShifts(Object.fromEntries(results));
    });
    return () => { stopped = true; };
  }, [subscriptions]);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick((value) => value + 1), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const {
    weekDays,
    selectedIndex,
    setSelectedIndex,
    selectedDateKey,
    selectedDateText,
    selectedDay,
    isToday,
    isPast,
    activeSubscriptions,
    visibleDeliveries,
    getTimeRange,
    getProductText,
  } = useResidentHomeDays({
    residentId,
    subscriptions,
    deliveries,
    serviceDayChanges,
  });

  const {
    selectedSubscription,
    closeDrawer,
    handleSubscriptionClick,
    handleChatClick,
    handleCallClick,
    handleApproveArrival,
    handleDeclineArrival,
  } = useResidentHomeDeliveryClicks({
    onViewSubscription,
    onDeliveryAction,
  });

  return (
    <>
      <ResidentHomeDays
        weekDays={weekDays}
        selectedIndex={selectedIndex}
        onSelectDay={setSelectedIndex}
      />

      <DayDeliveries
        isPast={isPast}
        isToday={isToday}
        selectedDay={selectedDay}
        selectedDateKey={selectedDateKey}
        selectedDateText={selectedDateText}

        visibleDeliveries={visibleDeliveries}
        activeSubscriptions={activeSubscriptions}
        providerShifts={providerShifts}
        outOfStation={outOfStation}

        getProductText={getProductText}
        getTimeRange={getTimeRange}

        onRequestService={onRequestService}
        onSaveNote={onSaveNote}
        handleSubscriptionClick={handleSubscriptionClick}
        handleApproveArrival={handleApproveArrival}
        handleDeclineArrival={handleDeclineArrival}
      />

      <ResidentVisitorDrawer
        selectedSubscription={selectedSubscription}
        closeDrawer={closeDrawer}
        handleChatClick={handleChatClick}
        handleCallClick={handleCallClick}
      />
    </>
  );
}

const DAYS_STARTING_MONDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function providerShiftStatus(shifts, now = projectNow()) {
  if (!Array.isArray(shifts) || shifts.length === 0) return '';
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = days[now.getDay()];
  const formatMinutes = (minutes) => {
    const hour = Math.floor(minutes / 60) % 24;
    const minute = minutes % 60;
    return time12(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
  };
  const todayShifts = shifts
    .filter((shift) => shift.days.includes(today))
    .map((shift) => {
      const from = minutesOf(shift.from);
      let to = minutesOf(shift.to);
      if (to <= from) to += 24 * 60;
      return { from, to };
    })
    .filter((shift) => Number.isFinite(shift.from) && Number.isFinite(shift.to))
    .sort((a, b) => a.from - b.from);
  if (!todayShifts.length) return 'Visitor has no shift scheduled today.';

  const current = now.getHours() * 60 + now.getMinutes();
  const active = todayShifts.find((shift) => shift.from <= current && current < shift.to);
  if (active) return { text: `Visitor is on duty until ${formatMinutes(active.to)}.`, tone: 'active' };

  const previous = todayShifts.filter((shift) => shift.to <= current).at(-1);
  const next = todayShifts.find((shift) => shift.from > current);
  if (previous && next) return { text: `Visitor is on break. Next shift starts at ${formatMinutes(next.from)}.`, tone: 'break' };
  if (next) return { text: `Visitor's next shift starts at ${formatMinutes(next.from)}.`, tone: 'upcoming' };
  return { text: 'Visitor duty hours have ended for today.', tone: 'ended' };
}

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

function useResidentHomeDays({ residentId, subscriptions, deliveries, serviceDayChanges }) {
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

function ResidentHomeDays({ weekDays, selectedIndex, onSelectDay }) {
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

function useResidentHomeDeliveryClicks({ onViewSubscription, onDeliveryAction }) {
  const [selectedSubscription, setSelectedSubscription] = useState(null);

  function closeDrawer() {
    setSelectedSubscription(null);
  }

  function handleSubscriptionClick(subscription) {
    if (onViewSubscription) onViewSubscription(subscription);
    else setSelectedSubscription(subscription);
  }

  function handleChatClick() {
    toast.info(`Opening chat with ${selectedSubscription?.visitorName}...`);
  }

  function handleCallClick() {
    toast.info(`Calling ${selectedSubscription?.visitorName}...`);
  }

  async function handleApproveArrival(delivery, event) {
    event.stopPropagation();
    try {
      await onDeliveryAction?.(Number(delivery.id), 'APPROVED');
      toast.success(`Delivery completed. Attendance marked for ${delivery.visitorName}.`, { duration: 3000 });
    } catch (error) {
      toast.error(error.message);
    }
  }

  async function handleDeclineArrival(delivery, event) {
    event.stopPropagation();
    try {
      await onDeliveryAction?.(Number(delivery.id), 'DECLINED');
      toast.success(`Arrival declined for ${delivery.visitorName}.`);
    } catch (error) {
      toast.error(error.message);
    }
  }

  return {
    selectedSubscription,
    closeDrawer,
    handleSubscriptionClick,
    handleChatClick,
    handleCallClick,
    handleApproveArrival,
    handleDeclineArrival,
  };
}

function DayDeliveries({ isPast, visibleDeliveries, activeSubscriptions, providerShifts, selectedDay, selectedDateText, onRequestService, selectedDateKey, isToday, getProductText, getTimeRange, outOfStation, handleSubscriptionClick, onSaveNote, handleApproveArrival, handleDeclineArrival }) {
  return (
    <div>
        <div className="resident-home-deliveries-row">
          <h2 className="resident-home-deliveries-heading">{isPast ? 'Past Deliveries' : 'Upcoming Deliveries'}</h2>
          <Badge className="resident-home-deliveries-services-badge">{visibleDeliveries.length} Services</Badge>
        </div>

        {activeSubscriptions.length > 0 && visibleDeliveries.length === 0 ? (
          <div className="resident-home-deliveries-no-deliveries-on-panel">
            No deliveries on {selectedDay}, {selectedDateText}.
          </div>
        ) : activeSubscriptions.length === 0 ? (
          <div className="resident-home-deliveries-panel">
            <div className="resident-home-deliveries-row-2">
              <Sparkles className="resident-home-deliveries-size-sparkles" />
            </div>
            <h3 className="resident-home-deliveries-no-upcoming-deliveries-heading">No Upcoming Deliveries</h3>
            <p className="resident-home-deliveries-start-by-requesting-a-service-text">Start by requesting a service</p>
            <Button onClick={() => onRequestService('New')} className="resident-home-deliveries-request-service-button">
              Request Service
            </Button>
          </div>
        ) : (
          <div className="resident-home-deliveries-grid">
            {visibleDeliveries.map((delivery, index) => (
              <ResidentDeliveryCard
                key={`${delivery.id}-${selectedDateKey}`}
                delivery={delivery}
                index={index}
                isToday={isToday}
                products={getProductText(delivery)}
                selectedDate={selectedDateKey}
                selectedDateText={selectedDateText}
                timeRange={getTimeRange(delivery)}
                providerShiftStatus={isToday ? providerShiftStatus(providerShifts[String(delivery.visitorId ?? delivery.providerId ?? '')]) : ''}
                outOfStation={outOfStation}
                onOpen={handleSubscriptionClick}
                onSaveNote={onSaveNote}
                onApprove={handleApproveArrival}
                onDecline={handleDeclineArrival}
              />
            ))}
          </div>
        )}
      </div>
  );
}

const LIVE_LABELS = {
  STARTED: 'Time started',
  ON_THE_WAY: 'On the way',
  ARRIVED: 'Arrived',
};

const STATUS_BADGES = {
  COMPLETED: { label: 'Completed', color: 'resident-delivery-card-status-badges-color' },
  DECLINED: { label: 'Declined', color: 'resident-delivery-card-status-badges-color-2' },
  DELAYED: { label: 'Delayed', color: 'resident-delivery-card-status-badges-color-3' },
  LOADING: { label: 'Checking...', color: 'resident-delivery-card-status-badges-color-4' },
};
const UPCOMING_BADGE = { label: 'Upcoming', color: 'resident-delivery-card-upcoming-badge-color' };

function DeliveryCoverage({ decision }) {
  if (!decision) {
    return null;
  }

  if (decision.action === 'alternate' && decision.coverageStatus !== 'ACCEPTED') {
    return <p className="resident-delivery-card-coverage-text">Coverage {(decision.coverageStatus || 'PENDING').toLowerCase()}</p>;
  }
  if (decision.action === 'alternate' && decision.neighbourName) {
    return (
      <div className="resident-delivery-card-row">
        <ArrowRight className="resident-delivery-card-size-arrowright" />
        <span className="resident-delivery-card-label">
          → {decision.neighbourName} · {decision.neighbourPhone}
        </span>
      </div>
    );
  }
  return (
    <div className="resident-delivery-card-row-2">
      <AlertTriangle className="resident-delivery-card-size-alerttriangle" />
      <span className="resident-delivery-card-service-paused-out-of-station-label">Service paused — out of station</span>
    </div>
  );
}

function LiveDeliveryDetails({ delivery, label, isToday, products, selectedDateText, timeRange, providerShiftStatus, onSaveNote, onApprove, onDecline }) {
  let liveDelivery;
  if (isToday) {
    liveDelivery = delivery.record;
  }

  return (
    <>
      <div className="resident-delivery-card-row-3">
        <span className="resident-delivery-card-label-2">{label}</span>
        <span className="resident-delivery-card-label-3">
          {delivery.windowStart.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
        </span>
      </div>
      <p className="resident-delivery-card-text">{delivery.visitorName}</p>
      {providerShiftStatus && delivery.visit === 'STARTED' && (
        <p className={`resident-delivery-card-provider-shift-status resident-delivery-card-provider-shift-status-${providerShiftStatus.tone}`}><Clock className="resident-delivery-card-size-clock" /> {providerShiftStatus.text}</p>
      )}
      {products && <p className="resident-delivery-card-text-2">{products}</p>}
      <div className="resident-delivery-card-panel">
        <p className="resident-delivery-card-text-3">
          <Clock className="resident-delivery-card-size-clock" />
          {selectedDateText} • {timeRange}
        </p>
        <p className="resident-delivery-card-text-3">
          <Package className="resident-delivery-card-size-clock" />
          {delivery.serviceType}
        </p>
      </div>

      {liveDelivery && !liveDelivery.isSkipped && (
        <div className="resident-delivery-card-panel-2" onClick={(event) => event.stopPropagation()}>
          <DeliveryInstruction
            key={`${liveDelivery.subscriptionId}-${liveDelivery.attendanceDate}`}
            delivery={liveDelivery}
            onSaveNote={onSaveNote}
          />
        </div>
      )}

      <div className="resident-delivery-card-panel-3">
        {delivery.visit === 'ARRIVED' ? (
          <>
            <p className="resident-delivery-card-service-provider-has-arrived-text">
              <Bell className="resident-delivery-card-size-bell" /> Service provider has arrived
            </p>
            <div className="resident-delivery-card-grid">
              <button
                onClick={(event) => onApprove(delivery, event)}
                className="resident-delivery-card-ok-button"
              >
                <CheckCircle2 className="resident-delivery-card-size-bell" /> OK
              </button>
              <button
                onClick={(event) => onDecline(delivery, event)}
                className="resident-delivery-card-ok-button"
              >
                <XCircle className="resident-delivery-card-size-bell" /> Decline
              </button>
            </div>
          </>
        ) : delivery.visit === 'ON_THE_WAY' ? (
          <p className="resident-delivery-card-visitor-is-on-the-way-text">
            <Navigation className="resident-delivery-card-size-bell" /> Visitor is on the way
          </p>
        ) : (
          <p className="resident-delivery-card-text-4">
            Waiting for the visitor to start the trip
          </p>
        )}
      </div>
    </>
  );
}

function ResidentDeliveryCard({
  delivery,
  index,
  isToday,
  products,
  selectedDate,
  selectedDateText,
  timeRange,
  providerShiftStatus,
  outOfStation,
  onOpen,
  onSaveNote,
  onApprove,
  onDecline,
}) {
  function openLiveDelivery() {
    if (delivery.visit !== 'ARRIVED') {
      onOpen(delivery);
    }
  }

  const liveLabel = LIVE_LABELS[delivery.visit];
  if (liveLabel) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={openLiveDelivery}
        className="resident-delivery-card-panel-4"
      >
        <LiveDeliveryDetails
          delivery={delivery}
          label={liveLabel}
          isToday={isToday}
          products={products}
          selectedDateText={selectedDateText}
          timeRange={timeRange}
          providerShiftStatus={providerShiftStatus}
          onSaveNote={onSaveNote}
          onApprove={onApprove}
          onDecline={onDecline}
        />
      </motion.div>
    );
  }

  const isDelayed = delivery.visit === 'DELAYED';
  const badge = STATUS_BADGES[delivery.visit] ?? UPCOMING_BADGE;
  let decision = null;
  if (outOfStation.active) {
    for (const serviceDecision of outOfStation.serviceDecisions) {
      if (serviceDecision.subscriptionId === delivery.id && serviceDecision.date === selectedDate) {
        decision = serviceDecision;
        break;
      }
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`resident-delivery-card-panel-5 ${
        isDelayed ? 'resident-delivery-card-panel-isdelayed' : 'resident-delivery-card-panel-not-isdelayed'
      }`}
    >
      <div onClick={() => onOpen(delivery)} className="resident-delivery-card-panel-6">
        <div className="resident-delivery-card-row-4">
          <Initials name={delivery.visitorName} className="resident-delivery-card-size-initials" />
          <div className="resident-delivery-card-panel-7">
            <div className="resident-delivery-card-row-5">
              <div>
                <h3 className="resident-delivery-card-heading">{delivery.serviceType}</h3>
                <p className="resident-delivery-card-text-5">{delivery.visitorName}</p>
              </div>
              <Badge className={`resident-delivery-card-badge ${badge.color}`}>{badge.label}</Badge>
            </div>

            {providerShiftStatus && !['ON_THE_WAY', 'ARRIVED'].includes(delivery.visit) && (
              <p className={`resident-delivery-card-provider-shift-status resident-delivery-card-provider-shift-status-${providerShiftStatus.tone}`}><Clock className="resident-delivery-card-size-clock" /> {providerShiftStatus.text}</p>
            )}

            <DeliveryCoverage decision={decision} />

            {products && <p className="resident-delivery-card-text-6">{products}</p>}
            {!outOfStation.active && (
              <div
                className={`resident-delivery-card-row-6 ${
                  isDelayed ? 'resident-delivery-card-panel-isdelayed-2' : 'resident-delivery-card-panel-not-isdelayed-2'
                }`}
              >
                <Clock className="resident-delivery-card-size-clock" />
                <span className="resident-delivery-card-label-4">
                  {selectedDateText} • {timeRange}
                </span>
              </div>
            )}
          </div>
          <ChevronRight className="resident-delivery-card-size-chevronright" />
        </div>
      </div>
    </motion.div>
  );
}

const NOTE_MAX = 240;

export function DeliveryInstruction({ delivery, onSaveNote, disabled = false }) {
  const saved = delivery.residentNote ?? '';
  const visitor = delivery.providerName || 'Your visitor';
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const editing = draft !== null || !saved;
  const text = draft ?? '';
  const locked = disabled || busy;

  const save = async (note) => {
    setBusy(true);
    try {
      await onSaveNote(delivery.subscriptionId, note, String(delivery.attendanceDate ?? '').slice(0, 10) || undefined);
      setDraft(null);
      if (note) toast.success(saved ? 'Instruction updated' : `Instruction sent to ${visitor}`);
      else toast.info('Instruction removed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update the instruction');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="delivery-instruction-instruction-for-text">
        <StickyNote className="delivery-instruction-size-stickynote" /> Instruction for {visitor}
      </p>
      {editing ? (
        <form
          className="delivery-instruction-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!locked && text.trim()) void save(text.trim());
          }}
        >
          <textarea
            aria-label={`Instruction for ${visitor}`}
            value={text}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={NOTE_MAX}
            disabled={locked}
            rows={3}
            placeholder="e.g. Please leave the milk at the gate."
            className="delivery-instruction-textarea"
          />
          <div className="delivery-instruction-row">
            <span className="delivery-instruction-label">{text.length}/{NOTE_MAX}</span>
            {saved && (
              <button type="button" onClick={() => setDraft(null)} disabled={locked} className="delivery-instruction-button">
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={locked || !text.trim()}
              className="delivery-instruction-submit-button"
            >
              <Send className="delivery-instruction-size-send" /> {saved ? 'Save changes' : 'Send'}
            </button>
          </div>
        </form>
      ) : (
        <div className="delivery-instruction-panel">
          <p className="delivery-instruction-text">{saved}</p>
          <div className="delivery-instruction-row-2">
            <span className="delivery-instruction-sent-label">
              <CheckCircle2 className="delivery-instruction-size-checkcircle2" /> Sent
            </span>
            <div className="delivery-instruction-row-3">
              <button
                type="button"
                onClick={() => setDraft(saved)}
                disabled={locked}
                className="delivery-instruction-button-2"
              >
                <Pencil className="delivery-instruction-size-checkcircle2" /> Edit
              </button>
              <button
                type="button"
                onClick={() => void save('')}
                disabled={locked}
                className="delivery-instruction-button-3"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ResidentVisitorDrawer({ selectedSubscription, closeDrawer, handleChatClick, handleCallClick }) {
  return (
    <Drawer open={!!selectedSubscription} onOpenChange={(open) => !open && closeDrawer()}>
        <DrawerContent className="resident-visitor-drawer-drawercontent">
          <DrawerHeader className="resident-visitor-drawer-drawerheader">
            <div className="resident-visitor-drawer-row">
              <Initials name={selectedSubscription?.visitorName} className="resident-visitor-drawer-size-initials" />
              <div className="resident-visitor-drawer-panel">
                <DrawerTitle className="resident-visitor-drawer-drawertitle">{selectedSubscription?.visitorName}</DrawerTitle>
                <DrawerDescription>{selectedSubscription?.serviceType}</DrawerDescription>
              </div>
              <div className="resident-visitor-drawer-row-2">
                <button
                  className="resident-visitor-drawer-button"
                  onClick={handleChatClick}
                >
                  <MessageSquare className="resident-visitor-drawer-size-messagesquare" />
                </button>
                <button
                  className="resident-visitor-drawer-button-2"
                  onClick={handleCallClick}
                >
                  <Phone className="resident-visitor-drawer-size-messagesquare" />
                </button>
              </div>
            </div>
          </DrawerHeader>
          <div className="resident-visitor-drawer-panel-2">
            <div className="resident-visitor-drawer-panel-3">
              <p>
                Schedule: <span className="resident-visitor-drawer-label">{selectedSubscription?.schedule}</span>
              </p>
              <p>
                Service Time:{' '}
                <span className="resident-visitor-drawer-label">
                  {selectedSubscription?.visitTime} – {selectedSubscription?.visitEndTime}
                </span>
              </p>
              <p>
                Address: <span className="resident-visitor-drawer-label">{selectedSubscription?.residentAddress}</span>
              </p>
            </div>
          </div>
          <DrawerFooter className="resident-visitor-drawer-drawerfooter">
            <Button variant="outline" onClick={closeDrawer}>
              Close
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
  );
}

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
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

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}
function getFirstDayOfMonth(year, month) {
  return new Date(year, month, 1).getDay();
}

const SERVICE_VARIANTS = {
  'Milk Delivery': {
    units: ['L', '½L'],
    variants: ['Full Cream', 'Low Fat', 'Skimmed'],
    defaultQty: 1,
    defaultUnit: 'L',
    defaultVariant: 'Full Cream',
  },
  Newspaper: {
    units: ['copy'],
    variants: ['Dawn', 'The News', 'Jang', 'Express', 'Tribune'],
    defaultQty: 1,
    defaultUnit: 'copy',
    defaultVariant: 'Dawn',
  },
  'Garbage Collection': {
    units: ['visit'],
    variants: ['Standard', 'Heavy Load'],
    defaultQty: 1,
    defaultUnit: 'visit',
    defaultVariant: 'Standard',
  },
};

function getServiceConfig(serviceType) {
  return (
    SERVICE_VARIANTS[serviceType] ?? {
      units: ['unit'],
      variants: ['Standard'],
      defaultQty: 1,
      defaultUnit: 'unit',
      defaultVariant: 'Standard',
    }
  );
}

export const ServiceDetailScreen = ({ subscription, residentId, serviceDayChanges = [], onSendDayChange, onBack, onPaymentUpdated }) => {
  const today = projectNow();
  const [pickedMonth, setPickedMonth] = React.useState(null);
  const calendarDate = pickedMonth ?? today;
  const calYear = calendarDate.getFullYear();
  const calMonth = calendarDate.getMonth();
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState(null);
  const cfg = getServiceConfig(subscription.serviceType);
  const upcoming = selectedDate && selectedDate > deliveryDateKey(today);
  const acceptedChange = acceptedChangesOn(serviceDayChanges, selectedDate).get(String(subscription.id));

  const subscriptionId = subscription.id;
  const id = Number(subscriptionId);
  const live = Number.isFinite(id) && id > 0;
  const [liveRecords, setRecords] = useState([]);
  const [billing, setBilling] = useState(null);

  useEffect(function refreshMonthlyBill() {
    if (!live) return;
    let cancelled = false;
    const monthNumber = calMonth + 1;
    const billingMonth = `${calYear}-${String(monthNumber).padStart(2, '0')}`;

    async function loadBilling() {
      try {
        const [attendanceResult, paymentResult] = await Promise.allSettled([
          axios.get(`/attendance/subscription/${id}`, { params: { year: calYear, month: monthNumber } }),
          axios.get(`/payments/subscription/${id}`, { params: { billingMonth } }),
        ]);
        const attendance = attendanceResult.status === 'fulfilled' ? attendanceResult.value : [];
        const payment = paymentResult.status === 'fulfilled' ? paymentResult.value : null;
        if (cancelled) return;
        setRecords(monthlyAttendance(attendance, subscriptionId));
        setBilling(monthlyPayment(payment));
      } catch {
        if (!cancelled) {
          setRecords([]);
          setBilling(null);
        }
      }
    }
    void loadBilling();
    const timer = window.setInterval(loadBilling, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [id, live, calYear, calMonth, subscriptionId]);
  const holidayDates = useHolidayDates(subscriptionId);
  const activityRecords = live ? liveRecords : MOCK_ATTENDANCE.filter((a) => a.subscriptionId === subscription.id);

  const recordMap = useMemo(() => {
    const map = {};
    activityRecords.forEach((r) => {
      map[r.date] = r.status;
    });
    return map;
  }, [activityRecords]);

  const presentCount = activityRecords.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const absentCount = activityRecords.filter((a) => a.status === 'Absent').length;
  const oosCount = activityRecords.filter((a) => a.status === 'OutOfStation').length;
  const dailyRate = live ? (billing?.dailyRate ?? 0) : 200;
  const totalPayment = live ? (billing?.totalAmount ?? 0) : presentCount * dailyRate;

  const daysInMonth = getDaysInMonth(calYear, calMonth);
  const firstDay = getFirstDayOfMonth(calYear, calMonth);

  const calendarCells = [];

  for (let i = 0; i < firstDay; i++) {
    calendarCells.push({ day: null, status: 'empty', dateStr: '' });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const month = String(calMonth + 1).padStart(2, '0');
    const dayStr = String(d).padStart(2, '0');
    const dateStr = `${calYear}-${month}-${dayStr}`;
    const cellDate = new Date(calYear, calMonth, d);
    const rawStatus = recordMap[dateStr];

    let status;
    if (cellDate > today) {
      status = 'future';
    } else if (cellDate.toDateString() === today.toDateString()) {
      status = 'today';
    } else if (rawStatus === 'Present' || rawStatus === 'Late') {
      status = 'present';
    } else if (rawStatus === 'Absent') {
      status = 'absent';
    } else if (rawStatus === 'OutOfStation') {
      status = 'outofstation';
    } else {
      status = 'future';
    }

    calendarCells.push({ day: d, status, dateStr });
  }

  const prevMonth = () => setPickedMonth(new Date(calYear, calMonth - 1, 1));
  const nextMonth = () => setPickedMonth(new Date(calYear, calMonth + 1, 1));

  const handleChat = () => toast.info(`Opening chat with ${subscription.visitorName}...`);
  const handleCall = () => toast.info(`Calling ${subscription.visitorName}...`);
  const handleDayClick = (cell) => {
    if (!cell.day || cell.status === 'empty') return;
    if (selectedDate === cell.dateStr) {
      setSelectedDate(null);
      setSelectedStatus(null);
      return;
    }
    setSelectedDate(cell.dateStr);
    setSelectedStatus(cell.status);
  };

  const getDayCell = (cell) => {
    if (!cell.day) return <div key={`e-${cell.dateStr}`} />;

    const isToday = cell.status === 'today';
    const isPresent = cell.status === 'present';
    const isAbsent = cell.status === 'absent';
    const isOos = cell.status === 'outofstation';
    const isFuture = cell.status === 'future';
    const isSelected = selectedDate === cell.dateStr;

    let bgClass = '';
    let textClass = 'service-detail-screen-text';
    let ringClass = '';
    let icon = null;

    if (isSelected) {
      bgClass = 'service-detail-screen-getdaycell';
      textClass = 'service-detail-screen-getdaycell-2';
      ringClass = 'service-detail-screen-getdaycell-3';
    } else if (isToday) {
      bgClass = 'service-detail-screen-getdaycell-4';
      textClass = 'service-detail-screen-getdaycell-2';
      ringClass = 'service-detail-screen-getdaycell-5';
    } else if (isPresent) {
      bgClass = 'service-detail-screen-getdaycell-6';
      textClass = 'service-detail-screen-getdaycell-7';
      icon = <CheckCircle2 className="service-detail-screen-size-checkcircle2" />;
    } else if (isAbsent) {
      bgClass = 'service-detail-screen-getdaycell-8';
      textClass = 'service-detail-screen-getdaycell-9';
      icon = <XIcon className="service-detail-screen-size-xicon" />;
    } else if (isOos) {
      bgClass = 'service-detail-screen-getdaycell-10';
      textClass = 'service-detail-screen-getdaycell-11';
    } else if (isFuture) {
      bgClass = 'service-detail-screen-getdaycell-12';
      textClass = 'service-detail-screen-getdaycell-13';
    }

    return (
      <button
        style={holidayDates.has(cell.dateStr) ? holidayStyle : undefined}
        title={holidayDates.has(cell.dateStr) ? 'Holiday' : undefined}
        key={cell.dateStr}
        type="button"
        onClick={() => handleDayClick(cell)}
        className={`service-detail-screen-button ${bgClass} ${textClass} ${ringClass} ${!isSelected && !isToday ? 'service-detail-screen-button-2' : ''}`}
      >
        <span>{cell.day}</span>
        {icon}
        {isOos && !isSelected && <div className="service-detail-screen-panel" />}
      </button>
    );
  };

  return (
    <div className="service-detail-screen-panel-2">
      <div className="service-detail-screen-panel-3">
        <div className="service-detail-screen-row">
          <button
            onClick={onBack}
            className="service-detail-screen-button-3"
          >
            <ArrowLeft className="service-detail-screen-size-arrowleft" />
          </button>
          <div className="service-detail-screen-panel-4">
            <h1 className="service-detail-screen-service-provider-record-title">Service Provider Record</h1>
            <p className="service-detail-screen-text-2">{subscription.serviceType}</p>
          </div>
          <div className="service-detail-screen-row-2">
            <button
              onClick={handleChat}
              className="service-detail-screen-button-3"
            >
              <MessageSquare className="service-detail-screen-size-arrowleft" />
            </button>
            <button
              onClick={handleCall}
              className="service-detail-screen-button-3"
            >
              <Phone className="service-detail-screen-size-arrowleft" />
            </button>
          </div>
        </div>

        <div className="service-detail-screen-panel-5">
          <div className="service-detail-screen-row-3">
            <Initials
              name={subscription.visitorName}
              className="service-detail-screen-size-initials"
            />
            <div className="service-detail-screen-panel-6">
              <h3 className="service-detail-screen-heading">{subscription.visitorName}</h3>
              <div className="service-detail-screen-row-4">
                <Clock className="service-detail-screen-size-clock" />
                <span className="service-detail-screen-text-2">
                  {subscription.visitTime} – {subscription.visitEndTime}
                </span>
              </div>
              <p className="service-detail-screen-text-3">{subscription.residentAddress}</p>
              <p className="service-detail-screen-active-since-text">
                Active since{' '}
                {new Date(subscription.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="service-detail-screen-panel-7">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="service-detail-screen-panel-8"
        >
          <h3 className="service-detail-screen-attendance-summary-heading">
            <CalendarIcon className="service-detail-screen-size-calendaricon" />
            Attendance Summary
          </h3>
          <div className="service-detail-screen-grid">
            <div className="service-detail-screen-column">
              <span className="service-detail-screen-label">{presentCount}</span>
              <span className="service-detail-screen-present-label">Present</span>
            </div>
            <div className="service-detail-screen-column-2">
              <span className="service-detail-screen-label-2">{absentCount}</span>
              <span className="service-detail-screen-absent-label">Absent</span>
            </div>
            <div className="service-detail-screen-column-3">
              <span className="service-detail-screen-label-3">{oosCount}</span>
              <span className="service-detail-screen-out-of-station-label">Out of Station</span>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="service-detail-screen-panel-8"
        >
          <div className="service-detail-screen-row-5">
            <h3 className="service-detail-screen-attendance-heading">Attendance</h3>
            <div className="service-detail-screen-row-6">
              <button
                onClick={prevMonth}
                className="service-detail-screen-button-4"
              >
                <ChevronLeft className="service-detail-screen-size-calendaricon" />
              </button>
              <span className="service-detail-screen-label-4">
                {MONTH_NAMES[calMonth]} {calYear}
              </span>
              <button
                onClick={nextMonth}
                className="service-detail-screen-button-4"
              >
                <ChevronRight className="service-detail-screen-size-calendaricon" />
              </button>
            </div>
          </div>

          <div className="service-detail-screen-grid-2">
            {DAY_LABELS.map((label, i) => (
              <div key={i} className="service-detail-screen-panel-9">
                {label}
              </div>
            ))}
          </div>

          <div className="service-detail-screen-grid-3">
            {calendarCells.map((cell, i) => (cell.day === null ? <div key={`empty-${i}`} /> : getDayCell(cell)))}
          </div>

          <div className="service-detail-screen-row-7">
            {[
              { color: 'service-detail-screen-servicedetailscreen-color', label: 'Present' },
              { color: 'service-detail-screen-servicedetailscreen-color-2', label: 'Absent' },
              { color: 'service-detail-screen-servicedetailscreen-color-3', label: 'Out of Station' },
              { color: 'service-detail-screen-getdaycell-4', label: 'Today' },
            ].map(({ color, label }) => (
              <div key={label} className="service-detail-screen-row-8">
                <div className={`service-detail-screen-panel-10 ${color} service-detail-screen-panel-11`} />
                <span className="service-detail-screen-label-5">{label}</span>
              </div>
            ))}
          </div>

          <AnimatePresence>
            {selectedDate && selectedStatus && (
              <motion.div
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: 'auto', marginTop: 16 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.22 }}
                className="service-detail-screen-panel-12"
              >
                <div className="service-detail-screen-row-9">
                  <p className="service-detail-screen-text-4">
                    {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(null);
                      setSelectedStatus(null);
                    }}
                    className="service-detail-screen-button-5"
                  >
                    <XIcon className="service-detail-screen-size-xicon-2" />
                  </button>
                </div>

                {selectedStatus === 'present' && (
                  <div className="service-detail-screen-panel-13">
                    <div className="service-detail-screen-row-10">
                      <CheckCircle2 className="service-detail-screen-size-checkcircle2-2" />
                      <div className="service-detail-screen-panel-4">
                        <p className="service-detail-screen-text-5">{subscription.serviceType}</p>
                        <p className="service-detail-screen-text-6">
                          {subscription.visitorName} · {subscription.visitTime}
                        </p>
                      </div>
                      <span className="service-detail-screen-done-label">Done</span>
                    </div>
                    {!acceptedChange && <div className="service-detail-screen-grid-4">
                      <div className="service-detail-screen-panel-14">
                        <p className="service-detail-screen-quantity-text">Quantity</p>
                        <p className="service-detail-screen-1-text">1 {cfg.defaultUnit}</p>
                      </div>
                      <div className="service-detail-screen-panel-14">
                        <p className="service-detail-screen-quantity-text">Type</p>
                        <p className="service-detail-screen-1-text">{cfg.defaultVariant}</p>
                      </div>
                    </div>}
                  </div>
                )}

                {selectedStatus === 'absent' && (
                  <div className="service-detail-screen-row-11">
                    <XIcon className="service-detail-screen-size-xicon-3" />
                    <div>
                      <p className="service-detail-screen-absent-text">{subscription.serviceType} — Absent</p>
                      <p className="service-detail-screen-did-not-show-up-text">{subscription.visitorName} did not show up</p>
                    </div>
                  </div>
                )}

                {selectedStatus === 'outofstation' && (
                  <div className="service-detail-screen-row-12">
                    <AlertTriangle className="service-detail-screen-size-alerttriangle" />
                    <div>
                      <p className="service-detail-screen-out-of-station-text">Out of Station</p>
                      <p className="service-detail-screen-text-7">Service was redirected or paused this day</p>
                    </div>
                  </div>
                )}

                {upcoming && live && residentId && onSendDayChange && (
                  <ServiceDayEditor key={selectedDate}
                    key={subscription.id + ":" + selectedDate}
                    subscription={subscription}
                    date={selectedDate}
                    changes={serviceDayChanges}
                    onSend={onSendDayChange}
                  />
                )}
                {!upcoming && acceptedChange && (
                  <ul className="service-detail-screen-list">
                    {acceptedChange.items.map((item) => (
                      <li key={item.productId}>{item.productName} ? {item.quantity} {item.unit}</li>
                    ))}
                  </ul>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="service-detail-screen-panel-8"
        >
          <h3 className="service-detail-screen-calendar-month-estimate-heading">Calendar-month estimate</h3>
          <div className="service-detail-screen-panel-15">
            <div className="service-detail-screen-row-13">
              <span className="service-detail-screen-present-days-label">Present Days</span>
              <span className="service-detail-screen-label-6">{presentCount}</span>
            </div>
            <div className="service-detail-screen-row-14">
              <span className="service-detail-screen-present-days-label">Daily Rate</span>
              <span className="service-detail-screen-label-7">
                {dailyRate > 0 ? `Rs. ${dailyRate.toLocaleString('en-PK')}` : 'Price not set'}
              </span>
            </div>
            <div className="service-detail-screen-panel-16">
              <div className="service-detail-screen-row-15">
                <div>
                  <p className="service-detail-screen-text-8">
                    {presentCount} × {dailyRate > 0 ? `Rs. ${dailyRate.toLocaleString('en-PK')}` : 'Price not set'}
                  </p>
                  <p className="service-detail-screen-total-payment-text">Total Payment</p>
                </div>
                <span className="service-detail-screen-rs-label">Rs. {totalPayment.toLocaleString('en-PK')}</span>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <div className="service-detail-screen-panel-17">
            <div className="service-detail-screen-row-16">
              <CalendarIcon className="service-detail-screen-size-calendaricon-2" />
              <span className="service-detail-screen-label-5">Schedule</span>
            </div>
            <div className="service-detail-screen-panel-18">{subscription.schedule?.replace(/,\s*/g, ', ')}</div>
          </div>
        </motion.div>

        {live && subscription.billingCycle !== 'DAILY' && <SubscriptionPayments key={subscription.id} subscriptionId={subscription.id} onUpdated={onPaymentUpdated} />}
      </div>
    </div>
  );
};

function ServiceDayEditor({ subscription, date, changes, onSend }) {
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [isSkipped, setIsSkipped] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = changes.some((change) => String(change.subscriptionId) === String(subscription.id)
    && serviceDayDate(change) === date && change.status === 'PENDING');

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSend(subscription.id, date, {
        quantity: !isSkipped && quantity ? Number(quantity) : undefined,
        notes: notes.trim() || undefined,
        isSkipped,
      });
      setQuantity('');
      setNotes('');
      toast.success('Change request sent to your visitor');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (pending) return <p role="status" className="service-day-editor-waiting-for-to-respond-text">Waiting for {subscription.visitorName} to respond.</p>;

  return (
    <form onSubmit={submit} className="service-day-editor-form">
      <label className="service-day-editor-skip-this-delivery-label">
        <input type="checkbox" checked={isSkipped} onChange={(event) => setIsSkipped(event.target.checked)} />
        Skip this delivery
      </label>
      {!isSkipped && (
        <label className="service-day-editor-delivery-quantity-label">
          Delivery quantity
          <input className="service-day-editor-number-field" type="number" min="0.01" max="9999" step="0.01"
            value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
      )}
      <label className="service-day-editor-delivery-quantity-label">
        Notes for your visitor
        <textarea className="service-day-editor-number-field" maxLength={255} value={notes}
          onChange={(event) => setNotes(event.target.value)} />
      </label>
      <button type="submit" className="service-day-editor-submit-button"
        disabled={saving || (!isSkipped && !quantity && !notes.trim())}>
        {saving ? 'Sending…' : 'Request delivery change'}
      </button>
    </form>
  );
}
