'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Badge, Button, Initials } from '@/global/components';
import { expandDays, subscriptionToUi } from '@/lib/communityMappers';
import { deliveryDateKey, minutesOf, time12 } from '@/lib/deliveryTime';
import { projectNow } from '@/lib/projectClock';
import './OutOfStation.css';
import { DeliveryOptions } from './DeliveryOptions';

// Out of Station screen
function servicesOnSelectedDates(dates, subscriptions, savedDates) {
  const services = [];
  for (const date of [...dates].sort()) {
    const day = new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' });
    for (const subscription of subscriptions) {
      if (subscription.status !== 'Active' || subscription.startDate > date) continue;
      const serviceKey = `${subscription.id}:${date}`;
      if (savedDates.has(serviceKey)) continue;

      const group = subscription.groups?.find((item) => item.days.includes(day));
      const worksThatDay = subscription.groups?.length ? Boolean(group) : expandDays(subscription.schedule).includes(day);
      if (!worksThatDay) continue;

      services.push({
        ...subscription,
        id: serviceKey,
        subscriptionId: subscription.id,
        date,
        visitTime: group ? time12(group.from) : subscription.visitTime,
        visitEndTime: group ? time12(group.to) : subscription.visitEndTime,
      });
    }
  }
  return services;
}

// Parent props come from ResidentApp (src/app/resident/page.jsx).
export function OutOfStationScreen({
  outOfStation, onOutOfStationChange, contacts, onAddAlternate,
  subscriptions, onSaveOutOfStation, onClose,
}) {
  const neighbours = contacts.filter((contact) => contact.linkedUserId);

  const [oosStep, setOosStep] = useState('calendar');
  const today = projectNow();
  const [pickedMonth, setPickedMonth] = useState(null);
  const calendarDate = pickedMonth ?? today;
  const calYear = calendarDate.getFullYear();
  const calMonth = calendarDate.getMonth();
  const [oosPickedDates, setOosPickedDates] = useState([]);

  const [serviceActions, setServiceActions] = useState({});
  const [lateTimes, setLateTimes] = useState({});
  const [saving, setSaving] = useState(false);
  const [serviceNeighbours, setServiceNeighbours] = useState({});
  const [allocationConfirmed, setAllocationConfirmed] = useState({});
  const [neighbourFlow, setNeighbourFlow] = useState(null);

  const todayStr = deliveryDateKey(today);

  const toggleDate = (dateStr) => {
    if (dateStr < todayStr) return;
    setOosPickedDates((prev) => (prev.includes(dateStr) ? prev.filter((d) => d !== dateStr) : [...prev, dateStr]));
  };

  const prevCalMonth = () => setPickedMonth(new Date(calYear, calMonth - 1, 1));
  const nextCalMonth = () => setPickedMonth(new Date(calYear, calMonth + 1, 1));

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

  function chooseDeliveryAction(subId, action) {
    if (action === 'alternate') {
      startNeighbourFlow(subId);
      return;
    }
    setServiceActions((prev) => ({ ...prev, [subId]: action }));
    clearNeighbourChanges(subId);
  }

  const startNeighbourFlow = (subId) => {
    setServiceActions((prev) => ({ ...prev, [subId]: 'alternate' }));
    clearNeighbourChanges(subId);
    setNeighbourFlow({ subId, step: 'select' });
  };

  const selectNeighbour = (subId, neighbourId) => {
    setServiceNeighbours((prev) => ({ ...prev, [subId]: [neighbourId] }));
    setAllocationConfirmed((prev) => ({ ...prev, [subId]: false }));
    setNeighbourFlow({ subId, step: 'confirm' });
  };

  const submitNeighbourRequest = (subId) => {
    const neighbour = neighbours.find((nb) => nb.id === serviceNeighbours[subId]?.[0]);
    if (!neighbour) {
      toast.error('Select a neighbour');
      return;
    }
    setAllocationConfirmed((prev) => ({ ...prev, [subId]: true }));
    toast.success(`${neighbour.name} selected`);
    setNeighbourFlow(null);
  };

  const cancelNeighbourAllocation = (subId) => {
    clearNeighbourChanges(subId);
    setServiceActions((prev) => ({ ...prev, [subId]: undefined }));
    setNeighbourFlow(null);
    toast.info('Neighbour changes cleared');
  };

  const savedServiceDates = new Set((outOfStation?.serviceDecisions ?? [])
    .map((decision) => `${decision.subscriptionId}:${decision.date}`));

  const datesToSkip = oosStep === 'calendar' ? savedServiceDates : new Set();
  const datedServices = servicesOnSelectedDates(oosPickedDates, subscriptions, datesToSkip);

  const alternateServices = datedServices.filter((s) => serviceActions[s.id] === 'alternate');

  function applyLateTimeToDates(service) {
    const dates = datedServices.filter((item) => item.subscriptionId === service.subscriptionId);
    setServiceActions((current) => ({ ...current, ...Object.fromEntries(dates.map((item) => [item.id, 'late'])) }));
    setLateTimes((current) => ({ ...current, ...Object.fromEntries(dates.map((item) => [item.id, current[service.id]])) }));
  }

  const handleSubmit = () => {
    if (saving || oosPickedDates.length === 0) return;
    const unassigned = alternateServices.find((s) => !allocationConfirmed[s.id]);
    if (unassigned) {
      toast.error(`Choose and confirm a neighbour for ${unassigned.serviceType}`);
      return;
    }
    const invalidLate = datedServices.find((service) => serviceActions[service.id] === 'late'
      && (!lateTimes[service.id] || minutesOf(lateTimes[service.id]) <= minutesOf(service.visitTime)));
    if (invalidLate) {
      toast.error(`Choose a time after the regular start for ${invalidLate.serviceType} on ${invalidLate.date}.`);
      return;
    }
    confirmOos();
  };

  const confirmOos = async () => {
    const decisions = datedServices
      .filter((s) => ['skip', 'alternate', 'late'].includes(serviceActions[s.id]))
      .map((s) => {
        const action = serviceActions[s.id];
        const selectedIds = action === 'alternate' ? (serviceNeighbours[s.id] ?? []) : [];
        const selectedNeighbours = selectedIds.map((id) => neighbours.find((n) => n.id === id)).filter((item) => Boolean(item));
        return {
          subscriptionId: s.subscriptionId,
          date: s.date,
          coverageStatus: action === 'alternate' ? 'PENDING' : null,
          serviceType: s.serviceType,
          visitorName: s.visitorName,
          action,
          lateTime: action === 'late' ? lateTimes[s.id] : null,
          neighbourId: selectedNeighbours[0]?.id ?? null,
          neighbourName: selectedNeighbours.map((nb) => nb.name).join(', ') || null,
          neighbourPhone: selectedNeighbours.map((nb) => nb.phone).join(', ') || null,
          neighbourAddress: selectedNeighbours[0]?.address ?? null,
          neighbourCoordinates: selectedNeighbours[0]?.coordinates ?? null,
        };
      });

    if (decisions.length === 0) {
      onClose();
      toast.success('Your deliveries will continue as scheduled.');
      return;
    }

    setSaving(true);
    try {
      if (onSaveOutOfStation) await onSaveOutOfStation(oosPickedDates, decisions);
      else onOutOfStationChange?.({ active: true, selectedDates: oosPickedDates, serviceDecisions: decisions });
      setOosStep('oos-success');
      toast.success('Out of Station database mein save ho gaya');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Out of Station save nahi ho saka');
    } finally {
      setSaving(false);
    }
  };

  if (oosStep === 'calendar') {
    return (
      <div className="out-of-station-screen-column">
        <div className="out-of-station-screen-row">
          <button
            onClick={onClose}
            aria-label="Close Out of Station"
            className="out-of-station-screen-button"
          >
            {/* Child props go to X (lucide-react). */}
            <X className="out-of-station-screen-size-x" />
          </button>
          <h1 className="out-of-station-screen-out-of-station-title">Out of Station</h1>
        </div>

        <div className="out-of-station-screen-panel">
          {/* Child props go to Calendar (OutOfStation.jsx). */}
          <Calendar
            calYear={calYear}
            calMonth={calMonth}
            todayStr={todayStr}
            oosPickedDates={oosPickedDates}
            prevCalMonth={prevCalMonth}
            nextCalMonth={nextCalMonth}
            toggleDate={toggleDate}
          />

          {oosPickedDates.length > 0 && (
            // Child props go to DeliveryOptions (DeliveryOptions.jsx).
            <DeliveryOptions
              datedServices={datedServices}
              serviceActions={serviceActions}
              neighbours={neighbours}
              serviceNeighbours={serviceNeighbours}
              allocationConfirmed={allocationConfirmed}
              lateTimes={lateTimes}
              onLateTime={(id, time) => setLateTimes((current) => ({ ...current, [id]: time }))}
              onApplyLateTimeToDates={applyLateTimeToDates}
              onChooseAction={chooseDeliveryAction}
              onEditNeighbour={(subId) => setNeighbourFlow({ subId, step: 'select' })}
            />
          )}
        </div>

        {oosPickedDates.length > 0 && (
          // Child props go to ConfirmChanges (OutOfStation.jsx).
          <ConfirmChanges datedServices={datedServices} serviceActions={serviceActions} onSubmit={handleSubmit} saving={saving} />
        )}

        {neighbourFlow && (
          // Child props go to NeighbourSelection (OutOfStation.jsx).
          <NeighbourSelection
            neighbourFlow={neighbourFlow}
            neighbours={neighbours}
            serviceNeighbours={serviceNeighbours}
            cancelNeighbourAllocation={cancelNeighbourAllocation}
            selectNeighbour={selectNeighbour}
            setNeighbourFlow={setNeighbourFlow}
            submitNeighbourRequest={submitNeighbourRequest}
          />
        )}
      </div>
    );
  }

  return (
    // Child props go to Confirmation (OutOfStation.jsx).
    <Confirmation
      datedServices={datedServices}
      serviceActions={serviceActions}
      lateTimes={lateTimes}
      oosPickedDates={oosPickedDates}
      serviceNeighbours={serviceNeighbours}
      neighbours={neighbours}
      onAddAlternate={onAddAlternate}
      handleDone={onClose}
    />
  );
}

// Date selection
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
// Parent props come from Calendar (OutOfStation.jsx).
function CalendarGrid({ calYear, calMonth, todayStr, oosPickedDates, prevCalMonth, nextCalMonth, toggleDate }) {
  const buildCalendarCells = () => {
    const daysInMonth = getDaysInMonth(calYear, calMonth);
    const firstDay = getFirstDayOfMonth(calYear, calMonth);
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, dateStr: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  };

  const calendarCells = buildCalendarCells();

  return (
    <div className="out-of-station-calendar-panel">
      <div className="out-of-station-calendar-row">
        <button
          onClick={prevCalMonth}
          className="out-of-station-calendar-button"
        >
          {/* Child props go to ChevronLeft (lucide-react). */}
          <ChevronLeft className="out-of-station-calendar-size-chevronleft" />
        </button>
        <span className="out-of-station-calendar-label">
          {MONTH_NAMES[calMonth]} {calYear}
        </span>
        <button
          onClick={nextCalMonth}
          className="out-of-station-calendar-button"
        >
          {/* Child props go to ChevronRight (lucide-react). */}
          <ChevronRight className="out-of-station-calendar-size-chevronleft" />
        </button>
      </div>

      <div className="out-of-station-calendar-grid">
        {DAY_LABELS.map((l, i) => (
          <div key={i} className="out-of-station-calendar-panel-2">
            {l}
          </div>
        ))}
      </div>

      <div className="out-of-station-calendar-grid-2">
        {calendarCells.map((cell, i) => {
          if (!cell.day) return <div key={`e-${i}`} />;
          const isPast = cell.dateStr < todayStr;
          const isToday = cell.dateStr === todayStr;
          const isSelected = oosPickedDates.includes(cell.dateStr);

          let cls = 'out-of-station-calendar-element ';
          if (isPast) cls += 'out-of-station-calendar-appearance';
          else if (isSelected) cls += 'out-of-station-calendar-appearance-2';
          else if (isToday) cls += 'out-of-station-calendar-appearance-3';
          else cls += 'out-of-station-calendar-appearance-4';

          return (
            <div key={cell.dateStr} className={cls} onClick={() => !isPast && toggleDate(cell.dateStr)}>
              {cell.day}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Parent props come from OutOfStationScreen (OutOfStation.jsx).
function Calendar(props) {
  const { oosPickedDates, toggleDate } = props;
  return (
    <>
      {/* Child props go to CalendarGrid (OutOfStation.jsx). */}
      <CalendarGrid {...props} />

      <div className="out-of-station-calendar-row-2">
        <div className="out-of-station-calendar-row-3">
          <div className="out-of-station-calendar-panel-3" />
          <span className="out-of-station-calendar-selected-label">Selected</span>
        </div>
        <div className="out-of-station-calendar-row-3">
          <div className="out-of-station-calendar-panel-4" />
          <span className="out-of-station-calendar-selected-label">Today</span>
        </div>
      </div>

      {oosPickedDates.length > 0 && (
        // Child props go to motion.div (motion/react).
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="out-of-station-calendar-panel-5"
        >
          <p className="out-of-station-calendar-selected-text">
            Selected: {oosPickedDates.length} {oosPickedDates.length === 1 ? 'day' : 'days'}
          </p>
          <div className="out-of-station-calendar-row-4">
            {[...oosPickedDates].sort().map((d) => (
              <span
                key={d}
                onClick={() => toggleDate(d)}
                className="out-of-station-calendar-label-2"
              >
                {new Date(d + 'T00:00:00').toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })}
                {/* Child props go to X (lucide-react). */}
                <X className="out-of-station-calendar-size-x" />
              </span>
            ))}
          </div>
        </motion.div>
      )}
    </>
  );
}

export function formatOosDates(dates, emptyText = 'No dates selected') {
  if (dates.length === 0) return emptyText;
  const sorted = [...dates].sort();
  const formatted = sorted.map((d) => {
    const dt = new Date(d + 'T00:00:00');
    return dt.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' });
  });
  if (formatted.length <= 4) return formatted.join(', ');
  return `${formatted.slice(0, 3).join(', ')} + ${formatted.length - 3} more`;
}

// Neighbour selection
// Parent props come from OutOfStationScreen (OutOfStation.jsx).
function NeighbourSelection({
  neighbourFlow, neighbours, serviceNeighbours, cancelNeighbourAllocation,
  selectNeighbour, setNeighbourFlow, submitNeighbourRequest,
}) {
  const subId = neighbourFlow.subId;
  const chosen = neighbours.find((nb) => nb.id === serviceNeighbours[subId]?.[0]);
  const initials = (name) =>
    name
      .split(' ')
      .map((word) => word[0])
      .slice(0, 2)
      .join('');

  return createPortal(
    <div className="neighbour-selection-row">
      {/* Child props go to motion.div (motion/react). */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="neighbour-selection-panel"
      >
        <div className="neighbour-selection-row-2">
          <div>
            <p className="neighbour-selection-text">
              {neighbourFlow.step === 'select' ? 'Choose a neighbour' : 'Confirm delivery'}
            </p>
            <p className="neighbour-selection-text-2">
              {neighbourFlow.step === 'select'
                ? 'Select who should receive this delivery'
                : `The full delivery will go to ${chosen?.name ?? 'your neighbour'}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => cancelNeighbourAllocation(subId)}
            className="neighbour-selection-button"
            aria-label="Close"
          >
            {/* Child props go to X (lucide-react). */}
            <X className="neighbour-selection-size-x" />
          </button>
        </div>

        <div className="neighbour-selection-panel-2">
          {neighbourFlow.step === 'select' &&
            (neighbours.length === 0 ? (
              <div className="neighbour-selection-panel-3">
                <p className="neighbour-selection-no-neighbours-added-yet-text">No neighbours added yet</p>
                <p className="neighbour-selection-text-3">
                  Add a trusted neighbour from your profile first.
                </p>
              </div>
            ) : (
              <div className="neighbour-selection-panel-4">
                {neighbours.map((nb) => (
                  <button
                    key={nb.id}
                    type="button"
                    onClick={() => selectNeighbour(subId, nb.id)}
                    className="neighbour-selection-button-2"
                  >
                    <span className="neighbour-selection-label">
                      {initials(nb.name)}
                    </span>
                    <span className="neighbour-selection-label-2">
                      <span className="neighbour-selection-label-3">{nb.name}</span>
                      <span className="neighbour-selection-label-4">
                        {nb.location} Â· {nb.address}
                      </span>
                    </span>
                    {/* Child props go to ChevronRight (lucide-react). */}
                    <ChevronRight className="neighbour-selection-size-chevronright" />
                  </button>
                ))}
              </div>
            ))}

          {neighbourFlow.step === 'confirm' && chosen && (
            <div className="neighbour-selection-panel-5">
              <div className="neighbour-selection-row-3">
                <span className="neighbour-selection-label-5">
                  {initials(chosen.name)}
                </span>
                <div className="neighbour-selection-panel-6">
                  <p className="neighbour-selection-text-4">{chosen.name}</p>
                  <p className="neighbour-selection-text-5">{chosen.address}</p>
                </div>
              </div>

              <p className="neighbour-selection-text-6">
                Your service provider will deliver everything to this neighbour on the selected days.
              </p>

              <div className="neighbour-selection-grid">
                <button
                  type="button"
                  onClick={() => setNeighbourFlow({ subId, step: 'select' })}
                  className="neighbour-selection-button-3"
                >
                  Change neighbour
                </button>
                <button
                  type="button"
                  onClick={() => submitNeighbourRequest(subId)}
                  className="neighbour-selection-button-4"
                >
                  Confirm neighbour
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

// Confirmation
// Parent props come from OutOfStationScreen (OutOfStation.jsx).
function Confirmation({
  datedServices, serviceActions, lateTimes, oosPickedDates, serviceNeighbours, neighbours, onAddAlternate, handleDone,
}) {
  const selfList = datedServices.filter((s) => serviceActions[s.id] === 'self');
  const skipList = datedServices.filter((s) => serviceActions[s.id] === 'skip');
  const altList = datedServices.filter((s) => serviceActions[s.id] === 'alternate');
  const lateList = datedServices.filter((s) => serviceActions[s.id] === 'late');

  return (
    <div className="out-of-station-confirmation-column">
      <div className="out-of-station-confirmation-row">
        <div className="out-of-station-confirmation-row-2">
          {/* Child props go to CheckCircle2 (lucide-react). */}
          <CheckCircle2 className="out-of-station-confirmation-size-checkcircle2" />
        </div>
        <h1 className="out-of-station-confirmation-out-of-station-set-title">Out of Station Set</h1>
      </div>

      <div className="out-of-station-confirmation-panel">
        {/* Child props go to motion.div (motion/react). */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="out-of-station-confirmation-column-2"
        >
          <div className="out-of-station-confirmation-row-3">
            {/* Child props go to CheckCircle2 (lucide-react). */}
            <CheckCircle2 className="out-of-station-confirmation-size-checkcircle2-2" />
          </div>
          <h2 className="out-of-station-confirmation-all-done-heading">All Done!</h2>
          <p className="out-of-station-confirmation-text">Your out of station settings have been saved.</p>
        </motion.div>

        <div className="out-of-station-confirmation-panel-2">
          <p className="out-of-station-confirmation-out-of-station-days-text">Out of Station Days</p>
          <p className="out-of-station-confirmation-text-2">{formatOosDates(oosPickedDates)}</p>
        </div>

        {selfList.length > 0 && (
          <div className="out-of-station-confirmation-panel-3">
            <div className="out-of-station-confirmation-panel-4">
              <p className="out-of-station-confirmation-keep-at-my-address-text">Keep at my address</p>
            </div>
            <div className="out-of-station-confirmation-panel-5">
              {selfList.map((s) => (
                <div key={s.id} className="out-of-station-confirmation-row-4">
                  {/* Child props go to Initials (src/global/components/common/common.jsx). */}
                  <Initials name={s.visitorName} className="out-of-station-confirmation-size-initials" />
                  <div>
                    <p className="out-of-station-confirmation-text-3">{s.serviceType}</p>
                    <p className="out-of-station-confirmation-text-4">{s.visitorName}</p>
                  </div>
                  {/* Child props go to Badge (src/global/components/common/common.jsx). */}
                  <Badge className="out-of-station-confirmation-self-badge">Self</Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {skipList.length > 0 && (
          <div className="out-of-station-confirmation-panel-3">
            <div className="out-of-station-confirmation-panel-6">
              <p className="out-of-station-confirmation-paused-services-text">Paused Services</p>
            </div>
            <div className="out-of-station-confirmation-panel-5">
              {skipList.map((s) => (
                <div key={s.id} className="out-of-station-confirmation-row-4">
                  {/* Child props go to Initials (src/global/components/common/common.jsx). */}
                  <Initials name={s.visitorName} className="out-of-station-confirmation-size-initials" />
                  <div>
                    <p className="out-of-station-confirmation-text-3">{s.serviceType}</p>
                    <p className="out-of-station-confirmation-text-4">{s.visitorName}</p>
                  </div>
                  {/* Child props go to Badge (src/global/components/common/common.jsx). */}
                  <Badge className="out-of-station-confirmation-paused-badge">Paused</Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {altList.length > 0 && (
          <div className="out-of-station-confirmation-panel-3">
            <div className="out-of-station-confirmation-panel-6">
              <p className="out-of-station-confirmation-paused-services-text">Neighbour requests sent</p>
            </div>
            <div className="out-of-station-confirmation-panel-5">
              {altList.map((s) => {
                const selectedIds = serviceNeighbours[s.id] ?? [];
                return (
                  <div key={s.id} className="out-of-station-confirmation-panel-7">
                    <div className="out-of-station-confirmation-row-5">
                      {/* Child props go to Initials (src/global/components/common/common.jsx). */}
                      <Initials name={s.visitorName} className="out-of-station-confirmation-size-initials" />
                      <div className="out-of-station-confirmation-panel-8">
                        <p className="out-of-station-confirmation-text-3">{s.serviceType}</p>
                        <p className="out-of-station-confirmation-text-4">{s.visitorName}</p>
                      </div>
                      {/* Child props go to Badge (src/global/components/common/common.jsx). */}
                      <Badge className="out-of-station-confirmation-neighbour-badge">Neighbour</Badge>
                    </div>
                    <div className="out-of-station-confirmation-panel-9">
                      {selectedIds.map((id) => {
                        const nb = neighbours.find((item) => item.id === id);
                        if (!nb) return null;
                        return (
                          <div key={id} className="out-of-station-confirmation-panel-10">
                            <p className="out-of-station-confirmation-text-5">{nb.name}</p>
                            <p className="out-of-station-confirmation-text-6">{nb.address}</p>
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

        {!!lateList.length && (
          <section className="out-of-station-confirmation-panel-3">
            <h2 className="out-of-station-confirmation-paused-services-text">Late delivery requests sent</h2>
            <ul className="out-of-station-confirmation-panel-5">
              {lateList.map((s) => (
                <li key={s.id}>{s.serviceType} · {s.date} · {time12(lateTimes[s.id])} · Awaiting provider approval</li>
              ))}
            </ul>
          </section>
        )}

        {selfList.length === 0 && skipList.length === 0 && altList.length === 0 && lateList.length === 0 && (
          <div className="out-of-station-confirmation-row-6">
            {/* Child props go to AlertTriangle (lucide-react). */}
            <AlertTriangle className="out-of-station-confirmation-size-alerttriangle" />
            <p className="out-of-station-confirmation-text-7">
              No services were skipped or redirected to a neighbour â€” all services will run as normal.
            </p>
          </div>
        )}
      </div>

      <div className="out-of-station-confirmation-panel-11">
        {onAddAlternate && (
          // Child props go to Button (src/global/components/common/common.jsx).
          <Button
            onClick={onAddAlternate}
            className="out-of-station-confirmation-size-add-neighbour-button"
          >
            {/* Child props go to ArrowRight (lucide-react). */}
            <ArrowRight className="out-of-station-confirmation-size-arrowright" />
            Add Neighbour
          </Button>
        )}
        {/* Child props go to Button (src/global/components/common/common.jsx). */}
        <Button onClick={handleDone} className="out-of-station-confirmation-size-done-button">
          Done
        </Button>
      </div>
    </div>
  );
}

// Parent props come from OutOfStationScreen (OutOfStation.jsx).
function ConfirmChanges({ datedServices, serviceActions, onSubmit, saving }) {
  const anyActionSet = datedServices.some((service) => serviceActions[service.id]);
  const lateCount = datedServices.filter((service) => serviceActions[service.id] === 'late').length;
  return (
    // Child props go to motion.div (motion/react).
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="out-of-station-confirmation-panel-11"
    >
      {anyActionSet && (
        <p className="out-of-station-confirmation-self-skipped-with-neighbour-text">
          {datedServices.filter((s) => serviceActions[s.id] === 'self').length} self Â·{' '}
          {datedServices.filter((s) => serviceActions[s.id] === 'skip').length} skipped Â· {datedServices.filter((s) => serviceActions[s.id] === 'alternate').length} with neighbour
        </p>
      )}
      {/* Child props go to Button (src/global/components/common/common.jsx). */}
      {lateCount > 0 && <p className="out-of-station-confirmation-self-skipped-with-neighbour-text">{lateCount} late delivery request(s)</p>}
      <Button onClick={onSubmit} disabled={saving} className="out-of-station-confirmation-size-submit-button">
        {saving ? 'Saving…' : 'Submit'}
      </Button>
    </motion.div>
  );
}

// Saved Out of Station dates and delivery decisions
function getActivePeriods(periods) {
  const today = deliveryDateKey(projectNow());
  return periods.filter((period) => period.action === 'LATE'
    ? period.endDate >= today && ['ACTIVE', 'PENDING', 'DECLINED'].includes(period.status)
    : ['ACTIVE', 'PENDING'].includes(String(period.status).toUpperCase()));
}

export function useResidentOutOfStation(community, setResidentOos) {
  const { outOfStation: periods, outOfStationDecisions: decisions, subscriptions, alternates, saveOutOfStation, cancelOut } = community;

  useEffect(() => {
    const activePeriods = getActivePeriods(periods);
    if (!activePeriods.length) {
      setResidentOos({ active: false, selectedDates: [], serviceDecisions: [] });
      return;
    }
    const activeIds = new Set(activePeriods.map((period) => period.oosId));
    const dates = new Set();
    for (const period of activePeriods) {
      const cursor = new Date(`${String(period.startDate).slice(0, 10)}T00:00:00`);
      const end = new Date(`${String(period.endDate).slice(0, 10)}T00:00:00`);
      for (let day = 0; cursor <= end && day < 90; day++) {
        dates.add(deliveryDateKey(cursor));
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    const restoredDecisions = decisions
      .filter((row) => activeIds.has(row.oosId))
      .map((row) => {
        const sub = subscriptions.find((x) => x.subscriptionId === Number(row.subscriptionId));
        const alt = alternates.find((x) => x.alternateId === Number(row.alternateId));
        if (!sub) return null;
        const ui = subscriptionToUi(sub);
        return {
          subscriptionId: String(sub.subscriptionId),
          date: String(row.serviceDate).slice(0, 10),
          coverageStatus: row.coverageStatus,
          serviceType: ui.serviceType,
          visitorName: ui.visitorName,
          action: row.action === 'LATE' ? 'late' : row.action === 'SKIP' ? 'skip' : 'alternate',
          lateTime: row.lateVisitFrom,
          lateStatus: row.status,
          neighbourId: alt ? String(alt.alternateId) : null,
          neighbourName: alt?.name ?? null,
          neighbourPhone: alt?.phone ?? null,
          neighbourAddress: alt?.address ?? null,
          neighbourCoordinates: null,
        };
      })
      .filter(Boolean);
    setResidentOos({ active: true, selectedDates: [...dates].sort(), serviceDecisions: restoredDecisions });
  }, [periods, decisions, subscriptions, alternates, setResidentOos]);
  const saveResidentOos = async (dates, decisions = []) => {
    if (!dates.length) throw new Error('Kam az kam aik date select karein.');
    const sorted = [...dates].sort();
    const serviceDecisions = decisions.map((d) => ({
      subscriptionId: Number(d.subscriptionId),
      serviceDate: d.date,
      action: d.action === 'late' ? 'LATE' : d.action === 'skip' ? 'SKIP' : 'ALTERNATE',
      lateTime: d.lateTime,
      alternateId: d.neighbourId ? Number(d.neighbourId) : null,
    }));
    await saveOutOfStation({
      startDate: sorted[0],
      endDate: sorted[sorted.length - 1],
      action: 'PAUSE',
      decisions: serviceDecisions,
    });
  };
  const cancelResidentOos = async () => {
    const active = getActivePeriods(periods);
    if (active.length) await Promise.all(active.map((x) => cancelOut(x.oosId)));
    else throw new Error('Koi active Out of Station record nahi mila.');
  };

  return { saveResidentOos, cancelResidentOos };
}


