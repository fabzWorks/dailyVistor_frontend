import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { expandDays } from '../../../../lib/communityMappers';
import { deliveryDateKey, time12 } from '../../../../lib/deliveryTime';
import { projectNow } from '../../../../lib/projectClock';
import { Calendar } from '../OutOfStationCalendar/OutOfStationCalendar';
import { Confirmation, ConfirmChanges } from '../OutOfStationConfirmation/OutOfStationConfirmation';
import { NeighbourSelection } from '../NeighbourSelection/NeighbourSelection';
import { ScheduleOutOfStation } from '../OutOfStationButton/OutOfStationButton';
import { ServiceSelection } from '../OutOfStationDeliveryOptions/OutOfStationDeliveryOptions';
import './OutOfStationScreen.css';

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

export function OutOfStationScreen({
  openOosCalendar, onOosCalendarOpened, outOfStation, onOutOfStationChange, contacts,
  onAddAlternate, subscriptions, onSaveOutOfStation, onCancelOutOfStation, heading, children,
}) {
  const neighbours = contacts.filter((contact) => contact.linkedUserId);

  const [oosStep, setOosStep] = useState(openOosCalendar ? 'calendar' : 'idle');
  useEffect(() => {
    if (openOosCalendar) {
      setOosStep('calendar');
      onOosCalendarOpened();
    }
  }, [openOosCalendar, onOosCalendarOpened]);
  const today = projectNow();
  const [pickedMonth, setPickedMonth] = useState(null);
  const calendarDate = pickedMonth ?? today;
  const calYear = calendarDate.getFullYear();
  const calMonth = calendarDate.getMonth();
  const [oosPickedDates, setOosPickedDates] = useState([]);

  const [serviceActions, setServiceActions] = useState({});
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

  const handleSubmit = () => {
    if (oosPickedDates.length === 0) return;
    const unassigned = alternateServices.find((s) => !allocationConfirmed[s.id]);
    if (unassigned) {
      toast.error(`Choose and confirm a neighbour for ${unassigned.serviceType}`);
      return;
    }
    confirmOos();
  };

  const confirmOos = async () => {
    const decisions = datedServices
      .filter((s) => serviceActions[s.id] === 'skip' || serviceActions[s.id] === 'alternate')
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
          neighbourId: selectedNeighbours[0]?.id ?? null,
          neighbourName: selectedNeighbours.map((nb) => nb.name).join(', ') || null,
          neighbourPhone: selectedNeighbours.map((nb) => nb.phone).join(', ') || null,
          neighbourAddress: selectedNeighbours[0]?.address ?? null,
          neighbourCoordinates: selectedNeighbours[0]?.coordinates ?? null,
        };
      });

    if (decisions.length === 0) {
      handleDone();
      toast.success('Your deliveries will continue as scheduled.');
      return;
    }

    try {
      if (onSaveOutOfStation) await onSaveOutOfStation(oosPickedDates, decisions);
      else onOutOfStationChange?.({ active: true, selectedDates: oosPickedDates, serviceDecisions: decisions });
      setOosStep('oos-success');
      toast.success('Out of Station database mein save ho gaya');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Out of Station save nahi ho saka');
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
      if (onCancelOutOfStation) await onCancelOutOfStation();
      onOutOfStationChange?.({ active: false, selectedDates: [], serviceDecisions: [] });
      toast.success('Out of Station cancelled. Services resumed.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Cancel nahi ho saka');
    }
  };

  if (oosStep === 'calendar') {
    return (
      <div className="out-of-station-screen-column">
        <div className="out-of-station-screen-row">
          <button
            onClick={handleDone}
            className="out-of-station-screen-button"
          >
            <X className="out-of-station-screen-size-x" />
          </button>
          <h1 className="out-of-station-screen-out-of-station-title">Out of Station</h1>
        </div>

        <div className="out-of-station-screen-panel">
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
            <ServiceSelection
              datedServices={datedServices}
              serviceActions={serviceActions}
              neighbours={neighbours}
              serviceNeighbours={serviceNeighbours}
              allocationConfirmed={allocationConfirmed}
              onChooseAction={chooseDeliveryAction}
              onEditNeighbour={(subId) => setNeighbourFlow({ subId, step: 'select' })}
            />
          )}
        </div>

        {oosPickedDates.length > 0 && (
          <ConfirmChanges datedServices={datedServices} serviceActions={serviceActions} onSubmit={handleSubmit} />
        )}

        {neighbourFlow && (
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

  if (oosStep === 'oos-success') {
    return (
      <Confirmation
        datedServices={datedServices}
        serviceActions={serviceActions}
        oosPickedDates={oosPickedDates}
        serviceNeighbours={serviceNeighbours}
        neighbours={neighbours}
        onAddAlternate={onAddAlternate}
        handleDone={handleDone}
      />
    );
  }

  return (
    <div className="out-of-station-screen-panel-2">
      {heading}
      <ScheduleOutOfStation outOfStation={outOfStation} onOpen={() => setOosStep('calendar')} onCancel={handleCancelOos} />
      {children}
    </div>
  );
}
