import { MOCK_SUBSCRIPTIONS } from '@/lib/mock';
import { MonthServices } from '@/global/components';
import './ResidentSchedule.css';

// Parent props come from ResidentApp (src/app/resident/page.jsx).
export const ResidentSchedule = ({
  onViewSubscription,
  outOfStation,
  subscriptions,
  deliveries,
  serviceDayChanges,
  extraServiceRequests,
  servicePauses,
  splitServices,
  providerReplacements,
  assignments,
}) => {
  const mySubscriptions = subscriptions ?? MOCK_SUBSCRIPTIONS.filter((s) => s.residentId === 'r1');

  return (
    <div className="resident-schedule-panel">
      <h1 className="resident-schedule-my-schedule-title">My Schedule</h1>
      {/* Child props go to MonthServices (src/global/components/MonthServices/MonthServices.jsx). */}
      <MonthServices
        serviceDayChanges={serviceDayChanges}
        extraServiceRequests={extraServiceRequests}
        servicePauses={servicePauses}
        splitServices={splitServices}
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
    </div>
  );
};
