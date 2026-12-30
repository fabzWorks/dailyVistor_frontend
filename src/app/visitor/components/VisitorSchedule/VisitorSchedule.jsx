'use client';

import { projectNow, projectDateKey } from '../../../../lib/projectClock';
import { useEffect, useState } from 'react';
import { Calendar as CalendarIcon, ChevronRight, CheckCircle2, ArrowRight, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MOCK_SUBSCRIPTIONS } from '../../../../lib/mock';

import { expandDays } from '../../../../lib/communityMappers';
import { deliveryPhase, isProviderOnDuty } from '../../../../lib/deliveryTime';

import { MonthServices } from '@/global/components';
import { toast } from 'sonner';

import { CoworkerPicker } from '../CoworkerPicker/CoworkerPicker';
import { VisitorOutOfStationCalendar } from '../VisitorOutOfStationCalendar/VisitorOutOfStationCalendar';
import { OutOfStationSaved } from '../OutOfStationSaved/OutOfStationSaved';
import './VisitorSchedule.css';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function getServicesForDate(date, subscriptions) {
  const day = DAY_LABELS[new Date(date + 'T00:00:00').getDay()];
  return subscriptions.filter((subscription) => {
    if (subscription.status !== 'Active' || subscription.startDate > date) return false;
    if (subscription.groups?.length) {
      return subscription.groups.some((group) => group.days.includes(day));
    }
    return expandDays(subscription.schedule).includes(day);
  });
}

function summarizeCoverage(decisions) {
  const services = new Map();
  for (const decision of decisions) {
    const serviceKey = JSON.stringify([
      decision.residentId ?? `subscription:${decision.subscriptionId}`,
      decision.serviceType,
    ]);
    if (!services.has(serviceKey)) {
      services.set(serviceKey, {
        key: serviceKey,
        residentName: decision.residentName,
        serviceType: decision.serviceType,
        dates: new Set(),
        outcomes: new Map(),
      });
    }

    const service = services.get(serviceKey);
    const status = decision.action === 'skip'
      ? 'Paused'
      : (decision.coverageStatus || 'Pending').toLowerCase();
    const outcomeKey = JSON.stringify([decision.action, decision.alternateId ?? decision.alternateName, status]);
    if (!service.outcomes.has(outcomeKey)) {
      service.outcomes.set(outcomeKey, {
        key: outcomeKey,
        action: decision.action,
        alternateName: decision.alternateName,
        status,
        dates: new Set(),
      });
    }

    if (decision.date) {
      service.dates.add(decision.date);
      service.outcomes.get(outcomeKey).dates.add(decision.date);
    }
  }

  return [...services.values()];
}

const coverageDateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export const VisitorSchedule = ({
  openOosCalendar,
  onOosCalendarOpened,
  alternates,
  outOfStation,
  onOosChange,
  onViewClient,
  subscriptions,
  deliveries = [],
  onNavigate,
  assignments,
  assignedCoverage = [],
  deliveryRedirects,
  serviceDayChanges,
  servicePauses,
  shifts = [],
  providerLocation,
  serviceRadiusKm,
  onLoadNearbyProviders,
  onInviteProvider,
  invitationStatuses,
  onAddAlternate,
  onSaveOutOfStation,
  onCancelOutOfStation,
}) => {
  const allSubs = subscriptions ?? MOCK_SUBSCRIPTIONS;
  const myClients = allSubs.filter((s) => s.status === 'Active');
  const today = projectDateKey();

  const [oosStep, setOosStep] = useState(openOosCalendar ? 'calendar' : 'idle');
  useEffect(() => {
    if (openOosCalendar) onOosCalendarOpened();
  }, [openOosCalendar, onOosCalendarOpened]);
  const [pickedMonth, setCalendarMonth] = useState(null);
  const projectDate = projectNow();
  const calendarMonth = pickedMonth ?? new Date(projectDate.getFullYear(), projectDate.getMonth(), 1);
  const [selectedDate, setSelectedDate] = useState(null);
  const [serviceActions, setServiceActions] = useState({});
  const [serviceAlternateIds, setServiceAlternateIds] = useState({});
  const [providerConfirmed, setProviderConfirmed] = useState({});
  const [providerFlow, setProviderFlow] = useState(null);

  const setAction = (subId, action) => {
    setServiceActions((prev) => ({ ...prev, [subId]: action }));
    if (action !== 'alternate') {
      setServiceAlternateIds((prev) => {
        const n = { ...prev };
        delete n[subId];
        return n;
      });
      setProviderConfirmed((prev) => {
        const next = { ...prev };
        delete next[subId];
        return next;
      });
    }
  };

  const matchesService = (profession, serviceType) => {
    const normalize = (value) => value.toLowerCase().replace(/delivery|man|collector|\s/g, '');
    const professionKey = normalize(profession);
    const serviceKey = normalize(serviceType);
    return professionKey.includes(serviceKey) || serviceKey.includes(professionKey);
  };

  const startProviderFlow = (subId) => {
    setServiceActions((prev) => ({ ...prev, [subId]: 'alternate' }));
    setServiceAlternateIds((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
    setProviderConfirmed((prev) => ({ ...prev, [subId]: false }));
    setProviderFlow({ subId, step: 'select' });
  };

  const cancelProviderFlow = (subId) => {
    setServiceActions((prev) => ({ ...prev, [subId]: undefined }));
    setServiceAlternateIds((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
    setProviderConfirmed((prev) => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
    setProviderFlow(null);
  };

  const selectProvider = (subId, providerId) => {
    setServiceAlternateIds((prev) => ({ ...prev, [subId]: providerId }));
    setProviderFlow({ subId, step: 'confirm' });
  };

  const submitProviderRequest = (subId) => {
    const provider = alternates.find((item) => item.id === serviceAlternateIds[subId]);
    if (!provider) return;
    setProviderConfirmed((prev) => ({ ...prev, [subId]: true }));
    setProviderFlow(null);
    toast.success(`${provider.name} selected for coverage`);
  };

  const servicesForDay = selectedDate ? getServicesForDate(selectedDate, myClients) : [];
  const coverageForDay = selectedDate ? assignedCoverage.filter((row) =>
    String(row.senderRole).toUpperCase() === 'PROVIDER'
      && String(row.serviceDate ?? '').slice(0, 10) === selectedDate
      && row.status === 'ACCEPTED') : [];
  const alternateServices = servicesForDay.filter((s) => serviceActions[s.id] === 'alternate');
  const hasAnyAction = servicesForDay.some((s) => serviceActions[s.id]);

  const handleSubmit = () => {
    const unassigned = alternateServices.find((s) => !providerConfirmed[s.id]);
    if (unassigned) {
      toast.error(`Submit a provider request for ${unassigned.residentName}`);
      return;
    }
    confirmOos();
  };

  const confirmOos = async () => {
    if (!selectedDate) return;
    const allShiftAlternateId = servicesForDay.length > 0
      && servicesForDay.every((service) => serviceActions[service.id] === 'alternate'
        && providerConfirmed[service.id]
        && serviceAlternateIds[service.id] === serviceAlternateIds[servicesForDay[0].id])
      ? serviceAlternateIds[servicesForDay[0].id]
      : null;
    const decisions = allShiftAlternateId
      ? [{ subscriptionId: null, serviceType: 'All services', date: selectedDate, action: 'alternate', alternateId: allShiftAlternateId }]
      : servicesForDay
      .filter((s) => serviceActions[s.id] === 'skip' || serviceActions[s.id] === 'alternate')
      .map((s) => {
        const action = serviceActions[s.id];
        const alt = alternates.find((a) => a.id === serviceAlternateIds[s.id]);
        return {
          subscriptionId: s.id,
          serviceType: s.serviceType,
          residentId: s.residentId,
          residentName: s.residentName,
          date: selectedDate,
          action,
          alternateId: alt?.id,
          coverageStatus: action === 'alternate' ? 'PENDING' : null,
          alternateName: alt?.name,
        };
      });
    if (decisions.length === 0) {
      setOosStep('idle');
      setSelectedDate(null);
      setServiceActions({});
      toast.success('Your deliveries will continue as scheduled.');
      return;
    }
    try {
      if (onSaveOutOfStation) await onSaveOutOfStation(selectedDate, decisions);
      onOosChange({ active: true, decisions });
      setOosStep('success');
      toast.success('Out of Station database mein save ho gaya');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Out of Station save nahi ho saka');
    }
  };

  const handleCancelOos = async () => {
    try {
      if (onCancelOutOfStation) await onCancelOutOfStation();
      onOosChange({ active: false, decisions: [] });
      setOosStep('idle');
      setSelectedDate(null);
      setServiceActions({});
      setServiceAlternateIds({});
      setProviderConfirmed({});
      setProviderFlow(null);
      toast.success('Out of Station cancelled. All services resumed.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Cancel nahi ho saka');
    }
  };

  const chooseDate = (date) => {
    setSelectedDate(date);
    setServiceActions({});
    setServiceAlternateIds({});
    setProviderConfirmed({});
    setProviderFlow(null);
  };

  if (oosStep === 'calendar') {
    return (
      <div className="visitor-schedule-column">
        <div className="visitor-schedule-row">
          <div className="visitor-schedule-row-2">
            <button
              onClick={() => {
                setOosStep('idle');
                chooseDate(null);
              }}
              className="visitor-schedule-button"
            >
              <X className="visitor-schedule-size-x" />
            </button>
            <div>
              <h1 className="visitor-schedule-out-of-station-title">Out of Station</h1>
              <p className="visitor-schedule-select-a-day-to-manage-your-services-text">Select a day to manage your services</p>
            </div>
          </div>
        </div>

        <div className="visitor-schedule-panel">
          <VisitorOutOfStationCalendar
            calendarMonth={calendarMonth}
            setCalendarMonth={setCalendarMonth}
            today={today}
            selectedDate={selectedDate}
            onSelectDate={chooseDate}
          />

          <AnimatePresence>
            {selectedDate && (
              <motion.div
                key={selectedDate}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="visitor-schedule-panel-2"
              >
                <div className="visitor-schedule-panel-3">
                  <p className="visitor-schedule-services-on-text">
                    Services on{' '}
                    {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </p>
                </div>

                {servicesForDay.length === 0 && coverageForDay.length === 0 ? (
                  <div className="visitor-schedule-panel-4">
                    <CheckCircle2 className="visitor-schedule-size-checkcircle2" />
                    <p className="visitor-schedule-no-services-scheduled-for-this-day-text">No services scheduled for this day</p>
                  </div>
                ) : (
                  <>
                    {coverageForDay.length > 0 && (
                      <div className="visitor-schedule-accepted-coverage-list">
                        <p className="visitor-schedule-choose-what-happens-to-each-service-text">Coworker deliveries for this day</p>
                        {coverageForDay.map((covered) => {
                          const delivery = deliveries.find((item) => item.isCoverageDelivery
                            && String(item.coverageRequestId) === String(covered.oosId)
                            && String(item.subscriptionId) === String(covered.subscriptionId));
                          const phase = delivery ? deliveryPhase(delivery) : 'upcoming';
                          const canNavigate = selectedDate === today && delivery && onNavigate
                            && (phase === 'on_the_way' || ((delivery.isCoverageDelivery || isProviderOnDuty(shifts)) && ['started', 'delayed'].includes(phase)));
                          return (
                            <div key={`accepted-coverage-${covered.oosId}-${covered.subscriptionId ?? 'shift'}`} className="visitor-schedule-accepted-coverage-card">
                              <div>
                                <p className="visitor-schedule-text-2">{covered.serviceName || 'Service'} · Coworker coverage</p>
                                <p className="visitor-schedule-text-3">{covered.residentName || covered.senderName} · {covered.visitFrom}–{covered.visitTo}</p>
                                <p className="visitor-schedule-text-4">Accepted for this day only</p>
                              </div>
                              {canNavigate && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await onNavigate(delivery);
                                    } catch (error) {
                                      toast.error(error instanceof Error ? error.message : 'Navigation start nahi ho saki');
                                    }
                                  }}
                                  className="visitor-schedule-start-navigation"
                                >
                                  Start navigation
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="visitor-schedule-panel-3">
                      <p className="visitor-schedule-choose-what-happens-to-each-service-text">Choose what happens to each service</p>
                      <p className="visitor-schedule-text">
                        Choose Self, Don&apos;t take, or Service provider. Choose the same coworker for every service to send one full-shift request; choose one service to transfer only that resident.
                      </p>
                    </div>

                    {servicesForDay.map((sub) => {
                      const action = serviceActions[sub.id];
                      const provider = alternates.find((item) => item.id === serviceAlternateIds[sub.id]);
                      const delivery = deliveries.find((item) => String(item.subscriptionId) === String(sub.id));
                      const phase = delivery ? deliveryPhase(delivery) : null;
                      const canNavigate = selectedDate === today && delivery && onNavigate &&
                        (phase === 'on_the_way' || ((delivery.isCoverageDelivery || isProviderOnDuty(shifts)) && ['started', 'delayed'].includes(phase)));
                      return (
                        <div key={sub.id} className="visitor-schedule-panel-5">
                          <div>
                            <p className="visitor-schedule-text-2">{sub.serviceType}</p>
                            <p className="visitor-schedule-text-3">
                              {sub.residentName} · {sub.visitTime}
                            </p>
                          {canNavigate && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await onNavigate(delivery);
                                } catch (error) {
                                  toast.error(error instanceof Error ? error.message : 'Navigation start nahi ho saki');
                                }
                              }}
                              className="visitor-schedule-start-navigation"
                            >
                              Start navigation
                            </button>
                          )}
                          </div>
                          <label className="visitor-schedule-coverage-option-label">
                            Coverage option
                          </label>
                          <select
                            value={action ?? ''}
                            onChange={(event) => {
                              const value = event.target.value;
                              if (value === 'alternate') startProviderFlow(sub.id);
                              else setAction(sub.id, value);
                            }}
                            className={`visitor-schedule-select ${
                              action === 'self'
                                ? 'visitor-schedule-select-self'
                                : action === 'skip'
                                  ? 'visitor-schedule-select-skip'
                                  : action === 'alternate'
                                    ? 'visitor-schedule-select-alternate'
                                    : 'visitor-schedule-select-not-alternate'
                            }`}
                          >
                            <option value="" disabled>
                              Choose an option
                            </option>
                            <option value="self">Self — keep this service</option>
                            <option value="skip">Don&apos;t take — pause this service</option>
                            <option value="alternate">Coworker — transfer service</option>
                          </select>

                          {action === 'self' && (
                            <p className="visitor-schedule-text-4">
                              You will continue handling this resident yourself.
                            </p>
                          )}
                          {action === 'skip' && (
                            <p className="visitor-schedule-text-5">
                              This resident&apos;s service will be paused for the selected day.
                            </p>
                          )}
                          {action === 'alternate' && providerConfirmed[sub.id] && provider && (
                            <button
                              type="button"
                              onClick={() => setProviderFlow({ subId: sub.id, step: 'confirm' })}
                              className="visitor-schedule-button-2"
                            >
                              <span>
                                <span className="visitor-schedule-coworker-selected-label">Coworker selected</span>
                                <span className="visitor-schedule-label">
                                  {provider.name} · {provider.profession}
                                </span>
                              </span>
                              <span className="visitor-schedule-edit-label">Edit</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {selectedDate && servicesForDay.length > 0 && (
            <div className="visitor-schedule-panel-6">
              <button
                disabled={!hasAnyAction}
                onClick={handleSubmit}
                className={`visitor-schedule-confirm-changes-button ${
                  hasAnyAction ? 'visitor-schedule-confirm-changes-hasanyaction' : 'visitor-schedule-confirm-changes-not-hasanyaction'
                }`}
              >
                Confirm Changes
              </button>
            </div>
          )}
        </div>

        {providerFlow && (
          <CoworkerPicker
            providerFlow={providerFlow}
            servicesForDay={servicesForDay}
            alternates={alternates}
            providerLocation={providerLocation}
            serviceRadiusKm={serviceRadiusKm}
            loadNearbyProviders={onLoadNearbyProviders}
            inviteProvider={onInviteProvider}
            invitationStatuses={invitationStatuses}
            matchesService={matchesService}
            serviceAlternateIds={serviceAlternateIds}
            cancelProviderFlow={cancelProviderFlow}
            selectProvider={selectProvider}
            submitProviderRequest={submitProviderRequest}
          />
        )}
      </div>
    );
  }

  if (oosStep === 'success') {
    return (
      <OutOfStationSaved
        outOfStation={outOfStation}
        selectedDate={selectedDate}
        onAddAlternate={onAddAlternate}
        onDone={() => setOosStep('idle')}
      />
    );
  }

  return (
    <div className="visitor-schedule-panel-7">
      <div>
        <h1 className="visitor-schedule-my-schedule-title">My Schedule</h1>
        <p className="visitor-schedule-no-services-scheduled-for-this-day-text">Out of station and your week · build 2026-11-23</p>
      </div>

      {outOfStation.active ? (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="visitor-schedule-panel-8"
        >
          <div className="visitor-schedule-row-3">
            <div className="visitor-schedule-row-4">
              <span className="visitor-schedule-label-2" />
              <span className="visitor-schedule-out-of-station-active-label">Out of Station Active</span>
            </div>
            <button onClick={handleCancelOos} className="visitor-schedule-cancel-button">
              Cancel
            </button>
          </div>
          <div className="visitor-schedule-panel-9">
            {summarizeCoverage(outOfStation.decisions).map((service) => {
              const outcomes = [...service.outcomes.values()];
              const paused = outcomes.every((outcome) => outcome.action === 'skip');
              return (
                <div key={service.key} className="visitor-schedule-row-5">
                  <div className={`visitor-schedule-row-6 ${paused ? 'visitor-schedule-panel-paused' : 'visitor-schedule-panel-not-paused'}`}>
                    {paused ? <X className="visitor-schedule-size-x-2" /> : <ArrowRight className="visitor-schedule-size-arrowright" />}
                  </div>
                  <div className="visitor-schedule-panel-10">
                    <p className="visitor-schedule-text-6">
                      {service.serviceType} &middot; {service.residentName}
                    </p>
                    {outcomes.map((outcome) => (
                      <div key={outcome.key} className="visitor-schedule-row-7">
                        <span className="visitor-schedule-label-3">
                          {outcome.alternateName && <>→ {outcome.alternateName}</>}
                          {service.dates.size > 1 && (
                            <span className="visitor-schedule-label-4">
                              {[...outcome.dates].sort().map((date) =>
                                coverageDateFormat.format(new Date(date + 'T00:00:00Z')),
                              ).join(', ')}
                            </span>
                          )}
                        </span>
                        <span className={`visitor-schedule-label-5 ${outcome.action === 'skip' ? 'visitor-schedule-label-skip' : 'visitor-schedule-label-not-skip'}`}>
                          {outcome.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      ) : (
        <button
          onClick={() => setOosStep('calendar')}
          className="visitor-schedule-button-3"
        >
          <span className="visitor-schedule-label-6">
            <CalendarIcon className="visitor-schedule-size-calendaricon" />
          </span>
          <div className="visitor-schedule-panel-11">
            <p className="visitor-schedule-out-of-station-text">Out of Station</p>
            <p className="visitor-schedule-select-a-day-to-manage-your-services-text">Select days and manage your services</p>
          </div>
          <ChevronRight className="visitor-schedule-size-chevronright" />
        </button>
      )}

      <MonthServices
        serviceDayChanges={serviceDayChanges}
        servicePauses={servicePauses}
        viewer="provider"
        subscriptions={allSubs}
        assignments={assignments}
        deliveryRedirects={deliveryRedirects}
        onOpen={onViewClient}
        badges={Object.fromEntries(
          outOfStation.decisions.filter((d) => d.action === 'alternate').map((d) => [
            d.subscriptionId + ':' + d.date,
            `Coverage ${(d.coverageStatus || 'PENDING').toLowerCase()}`,
          ]),
        )}
      />
    </div>
  );
};
