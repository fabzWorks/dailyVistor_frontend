'use client';

import { useEffect } from 'react';
import { projectNow } from '@/lib/projectClock';
import { deliveryPhase } from '@/lib/deliveryTime';
import { deliveryToTarget } from '@/lib/target';
import { NavigationView } from './NavigationView';
import { VisitorStopsMap } from '../home/VisitorStopsMap';

// Parent props come from VisitorApp (src/app/visitor/page.jsx).
export function VisitorMap({ deliveries = [], position, selectedId, onSelect, visitorName, onNavigate, onNear, onArrived }) {
  const now = projectNow();
  const selectedDelivery = deliveries.find((delivery) => String(delivery.subscriptionId) === String(selectedId));
  const selectedPhase = selectedDelivery ? deliveryPhase(selectedDelivery, now) : null;

  useEffect(() => {
    if (selectedId != null && (!selectedDelivery || ['completed', 'declined', 'skipped'].includes(selectedPhase))) {
      onSelect(null);
    }
  }, [selectedId, selectedDelivery, selectedPhase, onSelect]);

  if (!selectedDelivery || ['completed', 'declined', 'skipped'].includes(selectedPhase)) {
    return <VisitorStopsMap deliveries={deliveries} position={position} onNavigate={onNavigate} />;
  }

  const target = deliveryToTarget(selectedDelivery, visitorName);
  if (!target) {
    return <VisitorStopsMap deliveries={deliveries} position={position} onNavigate={onNavigate} />;
  }

  return (
    <NavigationView
      key={`${selectedDelivery.subscriptionId}-${target.deliveryDate}`}
      target={{ ...target, note: selectedDelivery.residentNote }}
      onClose={() => onSelect(null)}
      onNear={(eta) => onNear(selectedDelivery, eta)}
      onArrived={() => onArrived(selectedDelivery)}
      arrivedDone={selectedPhase === 'arrived'}
    />
  );
}
