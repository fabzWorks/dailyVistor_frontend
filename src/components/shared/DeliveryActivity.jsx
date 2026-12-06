'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Hourglass, Package } from 'lucide-react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { compareResidentDeliveryProgress, deliveryPhase, minutesOf, time12 } from '@/utils/deliveryTime';

const FILTERS = [
  { id: 'completed', phases: ['completed'], label: 'Completed', icon: CheckCircle2, badge: 'bg-emerald-100 text-emerald-700' },
  {
    id: 'pending',
    phases: ['upcoming', 'started', 'on_the_way', 'arrived'],
    label: 'Pending',
    icon: Hourglass,
    badge: 'bg-amber-100 text-amber-800',
  },
  { id: 'delayed', phases: ['delayed'], label: 'Delayed', icon: Clock, badge: 'bg-red-100 text-red-700' },
];

export function DeliveryActivity({ deliveries = [], forVisitor = false }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((tick) => tick + 1), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const now = new Date();
  const rows = deliveries
    .map((delivery) => ({ delivery, phase: deliveryPhase(delivery, now), arrivedAt: delivery.arrivedAt }))
    .sort((a, b) => (forVisitor ? 0 : compareResidentDeliveryProgress(a, b)) ||
      minutesOf(a.delivery.visitTime) - minutesOf(b.delivery.visitTime));

  return (
    <section className="space-y-4 px-4 pb-24 pt-5">
      <h2 className="text-lg font-bold text-slate-900">Today&apos;s deliveries</h2>
      <Tabs defaultValue="completed">
        <TabsList aria-label="Delivery status">
          {FILTERS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>{label}</TabsTrigger>
          ))}
        </TabsList>
        {FILTERS.map(({ id, phases, label, icon: Icon, badge }) => {
          const visible = rows.filter((row) => phases.includes(row.phase));
          return (
            <TabsContent key={id} value={id} className="mt-2 space-y-3">
              {visible.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                  <Package className="mx-auto mb-2 h-7 w-7 text-slate-400" />
                  <p className="text-sm text-slate-600">No {label.toLowerCase()} deliveries today.</p>
                </div>
              )}
              {visible.map(({ delivery }) => (
                <article
                  key={`${delivery.subscriptionId}-${delivery.attendanceDate}`}
                  className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
                >
                  <span className={`rounded-xl p-2.5 ${badge}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900">{delivery.serviceName || 'Service'}</p>
                    <p className="text-xs text-slate-500">
                      {forVisitor ? delivery.residentName || 'Resident' : delivery.providerName || 'Service provider'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {time12(delivery.visitTime)} - {time12(delivery.visitEndTime || delivery.visitTime)}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge}`}>{label}</span>
                </article>
              ))}
            </TabsContent>
          );
        })}
      </Tabs>
    </section>
  );
}
