'use client';
import { LedgerPanel } from '@/global/components/CommunityPanel/LedgerPanel';
import { HolidayNotice } from '@/global/components/CommunityPanel/HolidayNotice';

import { projectNow } from '../../../../lib/projectClock';
import { useEffect, useState } from 'react';
import { ArrowRight, X, CheckCircle2, MapPin, Clock, Package, Navigation, Loader2, CalendarDays, ChevronRight, StickyNote } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';

import { deliveryRows, parseGroups } from '../../../../lib/communityMappers';
import { PHASE_LABEL, deliveryDateKey, deliveryPhase, isDeliveryNavigationOpen, isLateTodayDelivery, isProviderOnDuty, minutesOf, time12 } from '../../../../lib/deliveryTime';
import { deliveryDistanceM, orderTodayDeliveries } from '../../../../lib/deliveryOrder';
import axios from '../../../../lib/axios';
import './VisitorHome.css';

const DAY_CHIPS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JS_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function currentShiftStatus(shifts, now) {
  const formatTime = (minutes) => {
    const hour = Math.floor(minutes / 60) % 24;
    const minute = minutes % 60;
    return time12(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
  };
  const day = JS_DAYS[now.getDay()];
  const dayShifts = (shifts ?? [])
    .filter((shift) => Array.isArray(shift.days) && shift.days.includes(day))
    .map((shift) => {
      const from = minutesOf(shift.from);
      let to = minutesOf(shift.to);
      if (to <= from) to += 24 * 60;
      return { label: shift.label || 'Work shift', from, to };
    })
    .filter((shift) => Number.isFinite(shift.from) && Number.isFinite(shift.to))
    .sort((a, b) => a.from - b.from);

  const current = now.getHours() * 60 + now.getMinutes();
  const active = dayShifts.find((shift) => shift.from <= current && current < shift.to);
  if (active) return { active: true, detail: `${active.label} until ${formatTime(active.to)}` };
  if (!dayShifts.length) return { active: false, detail: 'No shift scheduled today' };

  const previous = dayShifts.filter((shift) => shift.to <= current).at(-1);
  const next = dayShifts.find((shift) => shift.from > current);
  if (previous && next) return { active: false, detail: `Break · next shift at ${formatTime(next.from)}` };
  if (next) return { active: false, detail: `Next shift at ${formatTime(next.from)}` };
  return { active: false, detail: 'Duty hours ended for today' };
}

function ResidentInstruction({ note, className }) {
  if (!note) return null;

  return (
    <div className={`visitor-home-panel ${className}`}>
      <p className="visitor-home-instruction-from-resident-text">
        <StickyNote className="visitor-home-size-stickynote" /> Instruction from resident
      </p>
      <p className="visitor-home-text">{note}</p>
    </div>
  );
}

export const VisitorHome = ({ sessionUser, onCancelOos, outOfStation, onOpenOosCalendar, serviceName, providerId, deliveries, position, shifts, onNavigate, onArrived, onViewClient, oneTimeOrders = [], onOneTimeDelivered, onConfirmOneTimePayment }) => {

  const now = projectNow();
  const [, refreshShiftStatus] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => refreshShiftStatus((value) => value + 1), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monday = new Date(todayStart);
  monday.setDate(todayStart.getDate() - ((todayStart.getDay() + 6) % 7));
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
  const [pickedIndex, setSelectedIndex] = useState(null);
  const selectedIndex = pickedIndex ?? (todayStart.getDay() + 6) % 7;
  const selectedDate = weekDays[selectedIndex];
  const selectedKey = deliveryDateKey(selectedDate);
  const selectedDay = JS_DAYS[selectedDate.getDay()];
  const isToday = selectedDate.getTime() === todayStart.getTime();

  const weekdayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });
  const shiftStatus = currentShiftStatus(shifts, now);

  const [otherDay, setOtherDay] = useState({});
  useEffect(() => {
    if (isToday || !providerId) return;
    let cancelled = false;
    axios.get(`/attendance/today/${providerId}`, { params: { date: selectedKey } }).then(deliveryRows)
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

  const productText = (d) => {
    if (d.serviceDayItems?.length) return d.productDetails;
    const group = parseGroups(d.groupsJson)?.find((g) => g.days.includes(selectedDay));
    const items = group?.items?.map((i) => `${i.productName} - ${i.quantity}`).join(', ');
    return items || d.productDetails || '';
  };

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
    ? rows.find(({ delivery, phase }) =>
        ['on_the_way', 'arrived'].includes(phase) ||
        (phase === 'started' && isDeliveryNavigationOpen(delivery, now)
          && (delivery.isCoverageDelivery || isProviderOnDuty(shifts, now))))
    : undefined;
  const timeline = rows.filter((row) => row !== currentTask);

  const statusOf = (phase) => {
    const colors = {
      completed: 'visitor-home-colors-completed',
      delayed: 'visitor-home-colors-delayed',
      arrived: 'visitor-home-colors-arrived',
      on_the_way: 'visitor-home-colors-on-the-way',
      started: 'visitor-home-colors-started',
    };
    return { text: PHASE_LABEL[phase], cls: colors[phase] ?? 'visitor-home-statusof-cls' };
  };

  return (
    <div className="visitor-home-panel-2">
      <HolidayNotice />
      <LedgerPanel compact />
      <div>
        <h1 className="visitor-home-hello-title">Hello, {sessionUser?.name || 'there'} 👋</h1>
        <div className="visitor-home-row">
          {outOfStation.active ? (
            <span className="visitor-home-out-of-station-label">
              <span className="visitor-home-label" /> Out of Station
            </span>
          ) : (
            <span className="visitor-home-available-label">
              <span className="visitor-home-label-2" /> Available
            </span>
          )}
          {serviceName && <span className="visitor-home-label-3">{serviceName}</span>}
        </div>
      </div>

      {oneTimeOrders.length > 0 && <section className="visitor-home-panel" aria-label="Today’s one-time service orders">
        <h2>Today’s one-time orders</h2>
        {oneTimeOrders.map((order) => <div key={order.id} className="visitor-home-panel" style={{ marginTop: 10 }}>
          <strong>{order.residentName}</strong>
          <p>{order.notes || 'Milk order'} · Rs. {Number(order.totalAmount || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</p>
          <p>Status: {order.paymentStatus === 'PAID_PENDING_CONFIRMATION' ? 'Cash marked paid' : order.paymentStatus === 'PAID' ? 'Paid' : order.status}</p>
          {order.status === 'accepted' && <button type="button" onClick={() => onOneTimeDelivered?.(Number(order.id.replace('db-', '')))}>Mark delivered</button>}
          {order.paymentStatus === 'PAID_PENDING_CONFIRMATION' && <button type="button" onClick={() => onConfirmOneTimePayment?.(Number(order.id.replace('db-', '')))}>Confirm cash received</button>}
        </div>)}
      </section>}

      {outOfStation.active && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="visitor-home-panel-3"
        >
          <div className="visitor-home-row-2">
            <div className="visitor-home-row-3">
              <span className="visitor-home-label-4" />
              <span className="visitor-home-out-of-station-label-2">Out of Station</span>
            </div>
            <button onClick={onCancelOos} className="visitor-home-cancel-button">
              Cancel
            </button>
          </div>
          <div className="visitor-home-panel-4">
            {outOfStation.decisions.map((d) => (
              <div key={d.decisionId ?? `${d.subscriptionId}:${d.date}`} className="visitor-home-row-4">
                <div
                  className={`visitor-home-row-5 ${d.action === 'skip' ? 'visitor-home-panel-skip' : 'visitor-home-panel-not-skip'}`}
                >
                  {d.action === 'skip' ? <X className="visitor-home-size-x" /> : <ArrowRight className="visitor-home-size-arrowright" />}
                </div>
                <div className="visitor-home-panel-5">
                  <p className="visitor-home-text-2">
                    {d.serviceType} · {d.residentName}
                  </p>
                  {d.action === 'alternate' && d.alternateName && <p className="visitor-home-text-3">→ {d.alternateName}</p>}
                </div>
                <span
                  className={`visitor-home-label-5 ${d.action === 'skip' ? 'visitor-home-colors-delayed' : 'visitor-home-label-not-skip'}`}
                >
                  {d.action === 'skip' ? 'Paused' : (d.coverageStatus || 'Pending').toLowerCase()}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {!outOfStation.active && onOpenOosCalendar && (
        <button
          onClick={onOpenOosCalendar}
          className="visitor-home-button"
        >
          <span className="visitor-home-label-6">
            <CalendarDays className="visitor-home-size-calendardays" />
          </span>
          <div className="visitor-home-panel-6">
            <p className="visitor-home-out-of-station-text">Out of Station</p>
            <p className="visitor-home-label-3">Plan ahead — skip or redirect services</p>
          </div>
          <ChevronRight className="visitor-home-size-chevronright" />
        </button>
      )}

      <section className={`visitor-home-shifts-card ${shiftStatus.active ? 'visitor-home-shifts-active' : 'visitor-home-shifts-inactive'}`}>
        <span className="visitor-home-shifts-indicator" />
        <div className="visitor-home-shifts-copy">
          <div className="visitor-home-shifts-heading">Visitor duty</div>
          <p>{shiftStatus.detail}</p>
        </div>
        <strong>{shiftStatus.active ? 'Active' : 'Inactive'}</strong>
      </section>

      <div className="visitor-home-panel-7">
        <div className="visitor-home-row-6">
          <span className="visitor-home-label-7">
            <CheckCircle2 className="visitor-home-size-checkcircle2" />
          </span>
          <span className="visitor-home-label-8">{weekdayName}</span>
        </div>
        <p className="visitor-home-text-4">{rows.length}</p>
        <p className="visitor-home-deliveries-text">{weekdayName} Deliveries</p>
      </div>

      <div className="visitor-home-row-7">
        {weekDays.map((d, i) => (
          <button
            key={i}
            onClick={() => setSelectedIndex(i)}
            className={`visitor-home-button-2 ${
              selectedIndex === i ? 'visitor-home-button-3' : 'visitor-home-button-4'
            }`}
          >
            <span className="visitor-home-label-9">{DAY_CHIPS[i]}</span>
            <span className="visitor-home-label-10">{d.getDate()}</span>
          </button>
        ))}
      </div>

      {currentTask &&
        (() => {
          const { delivery: current, phase, distanceM } = currentTask;
          const dist = distanceText(distanceM);
          return (
            <section>
              <h2 className="visitor-home-current-task-heading">Current Task</h2>
              <div className="visitor-home-panel-8">
                <div className="visitor-home-row-8">
                  <span className="visitor-home-next-delivery-label">Next Delivery</span>
                  <span className="visitor-home-label-11">{time12(current.visitTime)}</span>
                </div>
                <div className="visitor-home-row-9">
                  <button type="button" className="visitor-home-resident-detail-button visitor-home-text-5" onClick={() => onViewClient?.(current)}>
                    {current.residentName || 'Resident'}
                  </button>
                  {dist && (
                    <span className="visitor-home-label-12">
                      <MapPin className="visitor-home-size-mappin" />
                      {dist}
                    </span>
                  )}
                </div>
                {productText(current) && <p className="visitor-home-text-6">{productText(current)}</p>}
                <div className="visitor-home-panel-9">
                  <p className="visitor-home-text-7">
                    <MapPin className="visitor-home-size-mappin-2" />
                    <span>{current.residentAddress || 'Address not added'}</span>
                  </p>
                  <p className="visitor-home-row-3">
                    <Clock className="visitor-home-size-clock" />
                    {todayStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {time12(current.visitTime)} -{' '}
                    {time12(current.visitEndTime)}
                  </p>
                  <p className="visitor-home-row-3">
                    <Package className="visitor-home-size-clock" />
                    {current.serviceName}
                  </p>
                </div>

                <ResidentInstruction note={current.residentNote} className="visitor-home-residentinstruction" />

                <div className="visitor-home-panel-10">
                  {phase === 'arrived' ? (
                    <p className="visitor-home-waiting-for-the-resident-s-ok-text">
                      <Loader2 className="visitor-home-size-loader2" /> Waiting for the resident&apos;s OK...
                    </p>
                  ) : (
                    <div className="visitor-home-grid">
                      <button
                        disabled={busy === current.subscriptionId}
                        onClick={() => run(current.subscriptionId, () => onNavigate(current))}
                        className="visitor-home-navigate-button"
                      >
                        <Navigation className="visitor-home-size-navigation" /> Navigate
                      </button>
                      <button
                        disabled={busy === current.subscriptionId}
                        onClick={() => run(current.subscriptionId, () => onArrived(current))}
                        className="visitor-home-navigate-button"
                      >
                        <CheckCircle2 className="visitor-home-size-navigation" /> Mark Arrived
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })()}

      <section>
        <h2 className="visitor-home-current-task-heading">{weekdayName}&apos;s Timeline</h2>
        {rows.length === 0 ? (
          <div className="visitor-home-no-deliveries-on-panel">
            No deliveries on {weekdayName}.
          </div>
        ) : timeline.length === 0 ? (
          <p className="visitor-home-no-other-deliveries-text">No other deliveries.</p>
        ) : (
          <div className="visitor-home-panel-11">
            {timeline.map(({ delivery: d, phase, distanceM }) => {
              const st = statusOf(phase);
              const dist = distanceText(distanceM);
              return (
                <div key={`${d.subscriptionId}-${selectedKey}`}>
                  <div className="visitor-home-row-10">
                    <span className="visitor-home-label-13">
                      <span className="visitor-home-label-14" />
                      {time12(d.visitTime)}
                    </span>
                    <span className="visitor-home-label-15">{d.serviceName}</span>
                  </div>
                  <div className="visitor-home-panel-12">
                    <div className="visitor-home-row-11">
                      <button type="button" className="visitor-home-resident-detail-button visitor-home-text-8" onClick={() => onViewClient?.(d)}>
                        {d.residentName || 'Resident'}
                      </button>
                      {dist ? (
                        <span className="visitor-home-label-16">
                          <MapPin className="visitor-home-size-mappin" />
                          {dist}
                        </span>
                      ) : (
                        <span className={`visitor-home-label-17 ${st.cls}`}>{st.text}</span>
                      )}
                    </div>
                    {productText(d) && <p className="visitor-home-text-9">{productText(d)}</p>}
                    <p className="visitor-home-text-10">
                      <MapPin className="visitor-home-size-mappin-3" />
                      {d.residentAddress || 'Address not added'}
                    </p>
                    <div className="visitor-home-row-12">
                      <p className="visitor-home-text-11">
                        <Clock className="visitor-home-size-mappin" />
                        {time12(d.visitTime)} - {time12(d.visitEndTime)}
                      </p>
                      {dist && <span className={`visitor-home-label-18 ${st.cls}`}>{st.text}</span>}
                    </div>
                    <ResidentInstruction note={d.residentNote} className="visitor-home-residentinstruction-2" />
                    {isToday && isLateTodayDelivery(d, now) && (d.isCoverageDelivery || isProviderOnDuty(shifts, now)) && (
                      <div className="visitor-home-late-action">
                        <p>You are late. Please hurry!</p>
                        <button
                          disabled={busy === d.subscriptionId}
                          onClick={() => run(d.subscriptionId, () => onNavigate(d))}
                        >
                          <Navigation className="visitor-home-size-navigation" /> Navigate now
                        </button>
                      </div>
                    )}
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
