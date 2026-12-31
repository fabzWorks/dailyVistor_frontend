'use client';
import { LedgerPanel } from '@/global/components/CommunityPanel/LedgerPanel';
import { HolidayNotice } from '@/global/components/CommunityPanel/HolidayNotice';

import { ArrowRight, Calendar as CalendarIcon, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Initials } from '@/global/components';
import { formatAddress } from '@/lib/communityMappers';
import { formatOosDates } from '../out-of-station/OutOfStation';
import { ResidentHomeDeliveries } from './ResidentHomeDeliveries';
import './ResidentHome.css';

export function ResidentHome({ sessionUser, profile, outOfStation, onOutOfStationChange, onCancelOutOfStation, onOpenOosCalendar, ...deliveryProps }) {
  const displayName = (profile?.name ?? sessionUser?.name ?? '').trim();
  const displayAddress = formatAddress(profile);

  async function handleCancelOos() {
    try {
      if (onCancelOutOfStation) await onCancelOutOfStation();
      onOutOfStationChange({ active: false, selectedDates: [], serviceDecisions: [] });
      toast.success('Out of Station cancelled. Services resumed.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Cancel nahi ho saka');
    }
  }

  return (
    <div className="resident-home-panel">
      <HolidayNotice />
      <LedgerPanel compact />
      <ResidentHomeHeader displayName={displayName} displayAddress={displayAddress} />
      <HomeOutOfStation
        outOfStation={outOfStation}
        onOpenOosCalendar={onOpenOosCalendar}
        onCancelOos={handleCancelOos}
      />
      {deliveryProps.oneTimeOrders?.length > 0 && <section className="home-out-of-station-panel" style={{ marginBottom: 20 }}>
        <h2>Today’s orders and receipts</h2>
        {deliveryProps.oneTimeOrders.map((order) => {
          const id = order.requestId ?? order.RequestId;
          const status = String(order.status ?? order.Status ?? '').toUpperCase();
          const paymentStatus = String(order.paymentStatus ?? order.PaymentStatus ?? 'UNPAID').toUpperCase();
          const date = String(order.startDate ?? order.StartDate ?? '').slice(0, 10).replaceAll('-', '');
          const amount = Number(order.totalAmount ?? order.TotalAmount ?? 0);
          return <div key={id} style={{ padding: '12px 0', borderTop: '1px solid #e2e8f0' }}>
            <strong>Milk order #{id}</strong>
            <p>{orderItemsText(order.notes ?? order.Notes ?? '') || 'Today’s service order'}</p>
            <p>Rs. {amount.toLocaleString('en-PK', { minimumFractionDigits: 2 })} · {status === 'COMPLETED' ? 'Delivered' : status.toLowerCase()}</p>
            {paymentStatus === 'PAID' ? <p>Paid · Receipt ORDER-{date}-{String(id).padStart(6, '0')}</p> : status === 'DELIVERED' ? <button type="button" onClick={() => deliveryProps.onMarkCashPaid?.(Number(id))}>Record payment</button> : paymentStatus === 'PAID_PENDING_CONFIRMATION' ? <p>Waiting for provider confirmation</p> : null}
          </div>;
        })}
      </section>}
      <ResidentHomeDeliveries
        {...deliveryProps}
        residentId={sessionUser?.userId}
        outOfStation={outOfStation}
      />
    </div>
  );
}

function orderItemsText(notes) {
  try {
    const items = JSON.parse(String(notes).split(' • Note: ')[0]);
    if (Array.isArray(items)) return items.map((item) => `${item.productName} (${item.quantity} ${item.unit})`).join(', ');
  } catch {}
  return notes;
}

function ResidentHomeHeader({ displayName, displayAddress }) {
  return (
    <header className="resident-home-header">
      <h1>Hello{displayName ? `, ${displayName}` : ''} ☀️</h1>
      <p>{displayAddress || 'Address not added'}</p>
    </header>
  );
}

function HomeOutOfStation({ outOfStation, onOpenOosCalendar, onCancelOos }) {
  return (
    <>
      {outOfStation.active && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="home-out-of-station-panel"
        >
          <div className="home-out-of-station-row">
            <div className="home-out-of-station-row-2">
              <span className="home-out-of-station-label" />
              <span className="home-out-of-station-out-of-station-label">Out of Station</span>
            </div>
            <button onClick={onCancelOos} className="home-out-of-station-cancel-button">
              Cancel
            </button>
          </div>
          <p className="home-out-of-station-text">{formatOosDates(outOfStation.selectedDates, '')}</p>

          {outOfStation.serviceDecisions.length === 0 ? (
            <p className="home-out-of-station-all-services-running-normally-text">All services running normally.</p>
          ) : (
            <div className="home-out-of-station-panel-2">
              {outOfStation.serviceDecisions.map((d) => (
                <div key={d.subscriptionId + ':' + d.date} className="home-out-of-station-row-3">
                  <Initials name={d.visitorName} className="home-out-of-station-size-initials" />
                  <div className="home-out-of-station-panel-3">
                    <p className="home-out-of-station-text-2">{d.serviceType}</p>
                    {d.action === 'alternate' && d.neighbourName ? (
                      <p className="home-out-of-station-text-3">
                        <ArrowRight className="home-out-of-station-size-arrowright" />
                        {d.neighbourName}
                      </p>
                    ) : (
                      <p className="home-out-of-station-paused-text">Paused</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {onOpenOosCalendar && (
        <OutOfStationButton active={outOfStation.active} description="Plan ahead — pause or redirect deliveries" onOpen={onOpenOosCalendar} />
      )}
    </>
  );
}

function OutOfStationButton({ active, description, onOpen }) {
  return (
    <button
      onClick={onOpen}
      className="out-of-station-button-button"
    >
      <span className="out-of-station-button-label">
        <CalendarIcon className="out-of-station-button-size-calendaricon" />
      </span>
      <div className="out-of-station-button-panel">
        <p className="out-of-station-button-text">{active ? 'Add more dates' : 'Out of Station'}</p>
        <p className="out-of-station-button-text-2">{description}</p>
      </div>
      <ChevronRight className="out-of-station-button-size-chevronright" />
    </button>
  );
}
