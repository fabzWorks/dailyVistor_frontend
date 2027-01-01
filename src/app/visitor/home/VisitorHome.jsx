'use client';

import { projectNow } from '../../../lib/projectClock';
import { useEffect, useState } from 'react';
import { ArrowRight, X, CheckCircle2, CalendarDays, ChevronRight } from 'lucide-react';
import { CurrentTask } from './CurrentTask';
import { DeliveryTimeline } from './DeliveryTimeline';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { NewVisitorBanner } from '@/app/resident/home/NewVisitorBanner';
import { SimpleAd } from '../tasks/simple add';

import { deliveryRows, parseGroups } from '../../../lib/communityMappers';
import { PHASE_LABEL, deliveryDateKey, deliveryPhase, isDeliveryNavigationOpen, minutesOf } from '../../../lib/deliveryTime';
import { deliveryDistanceM, orderTodayDeliveries } from '../../../lib/deliveryOrder';
import axios from '../../../lib/axios';
import './VisitorHome.css';

const DAY_CHIPS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JS_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Parent props come from VisitorApp (src/app/visitor/page.jsx).
export const VisitorHome = ({ sessionUser, ad, onCancelOos, outOfStation, onOpenOosCalendar, serviceName, providerId, deliveries, position, onNavigate, onArrived }) => {

  const now = projectNow();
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

  const rows = (isToday
    ? orderTodayDeliveries(deliveries ?? [], position, now)
    : [...(otherDay[selectedKey] ?? [])]
      .sort((a, b) => minutesOf(a.visitTime) - minutesOf(b.visitTime))
      .map((delivery) => ({ delivery, phase: deliveryPhase(delivery, now), distanceM: deliveryDistanceM(delivery, position) })))
    .filter(({ phase }) => !['completed', 'declined', 'skipped'].includes(phase));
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
        ['started', 'on_the_way', 'arrived'].includes(phase) && isDeliveryNavigationOpen(delivery, now))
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

      <SimpleAd ad={ad} />
      <NewVisitorBanner userId={sessionUser?.userId} />

      {outOfStation.active && (
        // Child props go to motion.div (motion/react).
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
                  {d.action === 'skip' ? /* Child props go to X (lucide-react). */ <X className="visitor-home-size-x" /> : /* Child props go to ArrowRight (lucide-react). */ <ArrowRight className="visitor-home-size-arrowright" />}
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
            {/* Child props go to CalendarDays (lucide-react). */}
            <CalendarDays className="visitor-home-size-calendardays" />
          </span>
          <div className="visitor-home-panel-6">
            <p className="visitor-home-out-of-station-text">Out of Station</p>
            <p className="visitor-home-label-3">Plan ahead — skip or redirect services</p>
          </div>
          {/* Child props go to ChevronRight (lucide-react). */}
          <ChevronRight className="visitor-home-size-chevronright" />
        </button>
      )}

      <div className="visitor-home-panel-7">
        <div className="visitor-home-row-6">
          <span className="visitor-home-label-7">
            {/* Child props go to CheckCircle2 (lucide-react). */}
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

      <CurrentTask
        currentTask={currentTask}
        todayStart={todayStart}
        distanceText={distanceText}
        productText={productText}
        busy={busy}
        run={run}
        onNavigate={onNavigate}
        onArrived={onArrived}
      />
      <DeliveryTimeline
        rows={rows}
        timeline={timeline}
        weekdayName={weekdayName}
        selectedKey={selectedKey}
        distanceText={distanceText}
        statusOf={statusOf}
        productText={productText}
      />
    </div>
    );
};


