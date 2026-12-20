'use client';

import { MOCK_SUBSCRIPTIONS } from '../../../../lib/mock';
import { MonthServices } from '@/global/components';
import { OutOfStationScreen } from '../OutOfStationScreen/OutOfStationScreen';
import './ResidentSchedule.css';

export const ResidentSchedule = ({
  openOosCalendar,
  onOosCalendarOpened,
  onViewSubscription,
  outOfStation,
  onOutOfStationChange,
  neighbours: contacts = [],
  onAddAlternate,
  subscriptions,
  deliveries,
  serviceDayChanges,
  servicePauses,
  providerReplacements,
  assignments,
  onSaveOutOfStation,
  onCancelOutOfStation,
}) => {
  const mySubscriptions = subscriptions ?? MOCK_SUBSCRIPTIONS.filter((s) => s.residentId === 'r1');

  return (
    <OutOfStationScreen
      openOosCalendar={openOosCalendar}
      onOosCalendarOpened={onOosCalendarOpened}
      outOfStation={outOfStation}
      onOutOfStationChange={onOutOfStationChange}
      contacts={contacts}
      onAddAlternate={onAddAlternate}
      subscriptions={mySubscriptions}
      onSaveOutOfStation={onSaveOutOfStation}
      onCancelOutOfStation={onCancelOutOfStation}
      heading={(
        <div>
          <h1 className="resident-schedule-my-schedule-title">My Schedule</h1>
          <p className="resident-schedule-text">Out of station and your week · build 2026-11-23</p>
        </div>
      )}
    >
      <MonthServices
        serviceDayChanges={serviceDayChanges}
        servicePauses={servicePauses}
        providerReplacements={providerReplacements}
        viewer="resident"
        subscriptions={mySubscriptions}
        deliveries={deliveries}
        assignments={assignments}
        onOpen={onViewSubscription}
        badges={Object.fromEntries(
          (outOfStation?.active ? outOfStation.serviceDecisions : [])
            .filter((d) => d.action === 'alternate' && d.coverageStatus === 'ACCEPTED').map((d) => [
            d.subscriptionId + ':' + d.date,
            `Coverage ${d.coverageStatus.toLowerCase()}`,
          ]),
        )}
      />
    </OutOfStationScreen>
  );
};
