'use client';
import { HolidayNotice } from '@/global/components/CommunityPanel/HolidayNotice';

import { projectNow } from '../../../lib/projectClock';
import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Hourglass, Navigation, Package } from 'lucide-react';
import { toast } from 'sonner';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '../tabs/tabs';
import { compareResidentDeliveryProgress, deliveryPhase, isProviderOnDuty, minutesOf, time12 } from '../../../lib/deliveryTime';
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

export function DeliveryActivity({ deliveries = [], forVisitor = false, onNavigate, shifts = [] }) {
  const [, setTick] = useState(0);
  useEffect(function refreshDeliveryStatus() {
    const timer = window.setInterval(() => setTick((tick) => tick + 1), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const now = projectNow();
  const startNavigation = async (delivery) => {
    try {
      await onNavigate(delivery);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Navigation start nahi ho saki');
    }
  };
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
      <HolidayNotice />
      <h2 className="delivery-activity-today-s-deliveries-heading">Today&apos;s deliveries</h2>
      <Tabs defaultValue="completed">
        <TabsList aria-label="Delivery status">
          {FILTERS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>{label}</TabsTrigger>
          ))}
        </TabsList>
        {FILTERS.map(({ id, phases, label, icon: Icon, badge }) => {
          const visible = rows.filter((row) => phases.includes(row.phase));
          return (
            <TabsContent key={id} value={id} className="delivery-activity-tabscontent">
              {visible.length === 0 && (
                <div className="delivery-activity-panel">
                  <Package className="delivery-activity-size-package" />
                  <p className="delivery-activity-no-deliveries-today-text">No {label.toLowerCase()} deliveries today.</p>
                </div>
              )}
              {visible.map(({ delivery, phase }) => (
                <article
                  key={`${delivery.subscriptionId}-${delivery.attendanceDate}`}
                  className="delivery-activity-card"
                >
                  <span className={`delivery-activity-label ${badge}`}>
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
                    {forVisitor && onNavigate && (phase === 'on_the_way' || ((delivery.isCoverageDelivery || isProviderOnDuty(shifts, now)) && ['started', 'delayed'].includes(phase))) && (
                      <button type="button" className="delivery-activity-navigate-button" onClick={() => startNavigation(delivery)}>
                        <Navigation size={15} /> Navigate
                      </button>
                    )}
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
