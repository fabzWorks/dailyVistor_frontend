'use client';

import { projectNow } from '../../../lib/projectClock';
import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Hourglass, Package } from 'lucide-react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '../tabs/tabs';
import { compareResidentDeliveryProgress, deliveryPhase, minutesOf, time12 } from '../../../lib/deliveryTime';
import './DeliveryActivity.css';

const FILTERS = [
  { id: 'completed', phases: ['completed'], label: 'Completed', icon: CheckCircle2, badge: 'delivery-activity-filters-badge' },
  {
    id: 'pending',
    phases: ['upcoming', 'started', 'on_the_way', 'arrived'],
    label: 'Pending',
    icon: Hourglass,
    badge: 'delivery-activity-filters-badge-2',
  },
  { id: 'delayed', phases: ['delayed'], label: 'Delayed', icon: Clock, badge: 'delivery-activity-filters-badge-3' },
];

// Parent props come from VisitorApp (src/app/visitor/page.jsx), ResidentActivity (src/app/resident/activity/ResidentActivity.jsx).
export function DeliveryActivity({ deliveries = [], forVisitor = false }) {
  const [, setTick] = useState(0);
  useEffect(function refreshDeliveryStatus() {
    const timer = window.setInterval(() => setTick((tick) => tick + 1), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const now = projectNow();
  const rows = deliveries.map((delivery) => ({
    delivery,
    phase: deliveryPhase(delivery, now),
    arrivedAt: delivery.arrivedAt,
  }));
  rows.sort(function compareDeliveries(first, second) {
    if (!forVisitor) {
      const progressOrder = compareResidentDeliveryProgress(first, second);
      if (progressOrder) return progressOrder;
    }
    return minutesOf(first.delivery.visitTime) - minutesOf(second.delivery.visitTime);
  });

  return (
    <section className="delivery-activity-section">
      <h2 className="delivery-activity-today-s-deliveries-heading">Today&apos;s deliveries</h2>
      {/* Child props go to Tabs (src/global/components/tabs/tabs.jsx). */}
      <Tabs defaultValue="completed">
        {/* Child props go to TabsList (src/global/components/tabs/tabs.jsx). */}
        <TabsList aria-label="Delivery status">
          {FILTERS.map(({ id, label }) => (
            // Child props go to TabsTrigger (src/global/components/tabs/tabs.jsx).
            <TabsTrigger key={id} value={id}>{label}</TabsTrigger>
          ))}
        </TabsList>
        {FILTERS.map(({ id, phases, label, icon: Icon, badge }) => {
          const visible = rows.filter((row) => phases.includes(row.phase));
          return (
            // Child props go to TabsContent (src/global/components/tabs/tabs.jsx).
            <TabsContent key={id} value={id} className="delivery-activity-tabscontent">
              {visible.length === 0 && (
                <div className="delivery-activity-panel">
                  {/* Child props go to Package (lucide-react). */}
                  <Package className="delivery-activity-size-package" />
                  <p className="delivery-activity-no-deliveries-today-text">No {label.toLowerCase()} deliveries today.</p>
                </div>
              )}
              {visible.map(({ delivery }) => (
                <article
                  key={`${delivery.subscriptionId}-${delivery.attendanceDate}`}
                  className="delivery-activity-card"
                >
                  <span className={`delivery-activity-label ${badge}`}>
                    {/* Child props go to the FILTERS icon in DeliveryActivity.jsx (lucide-react). */}
                    <Icon className="delivery-activity-size-icon" />
                  </span>
                  <div className="delivery-activity-panel-2">
                    <p className="delivery-activity-text">{delivery.serviceName || 'Service'}</p>
                    <p className="delivery-activity-text-2">
                      {forVisitor ? delivery.residentName || 'Resident' : delivery.providerName || 'Service provider'}
                    </p>
                    <p className="delivery-activity-text-3">
                      {time12(delivery.visitTime)} - {time12(delivery.visitEndTime || delivery.visitTime)}
                    </p>
                  </div>
                  <span className={`delivery-activity-label-2 ${badge}`}>{label}</span>
                </article>
              ))}
            </TabsContent>
          );
        })}
      </Tabs>
    </section>
  );
}
