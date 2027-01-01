'use client';

import { useState } from 'react';
import { deliveryDateKey } from '@/lib/deliveryTime';
import { projectNow } from '@/lib/projectClock';
import { ExtraServiceRequest } from '../schedule/ExtraServiceRequest';
import { ResidentTaskCard } from './ResidentTaskCard';

export function TakeSerForNeighbour({ residentId, subscriptions = [], neighbours = [], onSent }) {
  const [open, setOpen] = useState(false);
  const [subscriptionId, setSubscriptionId] = useState('');
  const [recipient, setRecipient] = useState('self');
  const [neighbourId, setNeighbourId] = useState('');

  const tomorrow = projectNow();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const date = deliveryDateKey(tomorrow);
  const services = subscriptions.filter((service) => service.status === 'Active'
    && service.serviceType.toLowerCase() === 'milk delivery'
    && (!service.startDate || service.startDate <= date));
  const subscription = services.find((service) => service.id === subscriptionId) ?? (services.length === 1 ? services[0] : null);
  const relatives = neighbours.filter((neighbour) => neighbour.status === 'ACTIVE' && neighbour.alternateType === 'NEIGHBOUR');
  const relative = relatives.find((neighbour) => neighbour.id === neighbourId);

  return (
    <ResidentTaskCard title="Extra milk for tomorrow" description="Request extra milk for yourself or a saved neighbour."
      applied={open} onToggle={() => setOpen(!open)} buttonText="takeserForNeighbour">
      {services.length === 0 ? <p>An active Milk Delivery subscription is needed.</p> : (
        <>
          <div className="next-day-milk-options">
            {services.length > 1 && (
              <label>Milk visitor
                <select value={subscriptionId} onChange={(event) => setSubscriptionId(event.target.value)}>
                  <option value="">Choose a milk visitor</option>
                  {services.map((service) => <option key={service.id} value={service.id}>{service.visitorName}</option>)}
                </select>
              </label>
            )}
            <label>Who will receive the extra milk?
              <select value={recipient} onChange={(event) => setRecipient(event.target.value)}>
                <option value="self">Myself</option>
                <option value="relative">Relative (saved neighbour)</option>
              </select>
            </label>
            {recipient === 'relative' && (
              relatives.length > 0 ? (
                <label>Relative
                  <select value={neighbourId} onChange={(event) => setNeighbourId(event.target.value)}>
                    <option value="">Choose a saved neighbour</option>
                    {relatives.map((neighbour) => (
                      <option key={neighbour.id} value={neighbour.id}>{neighbour.name}{neighbour.address ? ` · ${neighbour.address}` : ''}</option>
                    ))}
                  </select>
                </label>
              ) : <p>Add a neighbour to choose a relative.</p>
            )}
          </div>
          {subscription && (recipient === 'self' || relative) && (
            <ExtraServiceRequest key={`${subscription.id}:${date}`} subscription={subscription} date={date}
              residentId={residentId} nextDayMilk neighbourId={recipient === 'relative' ? Number(relative.id) : null} onSent={onSent} />
          )}
        </>
      )}
    </ResidentTaskCard>
  );
}
