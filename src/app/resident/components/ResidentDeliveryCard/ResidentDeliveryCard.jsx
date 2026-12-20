import { AlertTriangle, ArrowRight, Bell, CheckCircle2, ChevronRight, Clock, Navigation, Package, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { Badge, Initials } from '@/global/components';
import { DeliveryInstruction } from '../DeliveryInstruction/DeliveryInstruction';
import './ResidentDeliveryCard.css';

const LIVE_LABELS = {
  STARTED: 'Time started',
  ON_THE_WAY: 'On the way',
  ARRIVED: 'Arrived',
};

const STATUS_BADGES = {
  COMPLETED: { label: 'Completed', color: 'resident-delivery-card-status-badges-color' },
  DECLINED: { label: 'Declined', color: 'resident-delivery-card-status-badges-color-2' },
  DELAYED: { label: 'Delayed', color: 'resident-delivery-card-status-badges-color-3' },
  LOADING: { label: 'Checking...', color: 'resident-delivery-card-status-badges-color-4' },
};
const UPCOMING_BADGE = { label: 'Upcoming', color: 'resident-delivery-card-upcoming-badge-color' };

function DeliveryCoverage({ decision }) {
  if (!decision) {
    return null;
  }

  if (decision.action === 'alternate' && decision.coverageStatus !== 'ACCEPTED') {
    return <p className="resident-delivery-card-coverage-text">Coverage {(decision.coverageStatus || 'PENDING').toLowerCase()}</p>;
  }
  if (decision.action === 'alternate' && decision.neighbourName) {
    return (
      <div className="resident-delivery-card-row">
        <ArrowRight className="resident-delivery-card-size-arrowright" />
        <span className="resident-delivery-card-label">
          → {decision.neighbourName} · {decision.neighbourPhone}
        </span>
      </div>
    );
  }
  return (
    <div className="resident-delivery-card-row-2">
      <AlertTriangle className="resident-delivery-card-size-alerttriangle" />
      <span className="resident-delivery-card-service-paused-out-of-station-label">Service paused — out of station</span>
    </div>
  );
}

function LiveDeliveryDetails({ delivery, label, isToday, products, selectedDateText, timeRange, onSaveNote, onApprove, onDecline }) {
  let liveDelivery;
  if (isToday) {
    liveDelivery = delivery.record;
  }

  return (
    <>
      <div className="resident-delivery-card-row-3">
        <span className="resident-delivery-card-label-2">{label}</span>
        <span className="resident-delivery-card-label-3">
          {delivery.windowStart.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
        </span>
      </div>
      <p className="resident-delivery-card-text">{delivery.visitorName}</p>
      {products && <p className="resident-delivery-card-text-2">{products}</p>}
      <div className="resident-delivery-card-panel">
        <p className="resident-delivery-card-text-3">
          <Clock className="resident-delivery-card-size-clock" />
          {selectedDateText} • {timeRange}
        </p>
        <p className="resident-delivery-card-text-3">
          <Package className="resident-delivery-card-size-clock" />
          {delivery.serviceType}
        </p>
      </div>

      {liveDelivery && !liveDelivery.isSkipped && (
        <div className="resident-delivery-card-panel-2" onClick={(event) => event.stopPropagation()}>
          <DeliveryInstruction
            key={`${liveDelivery.subscriptionId}-${liveDelivery.attendanceDate}`}
            delivery={liveDelivery}
            onSaveNote={onSaveNote}
          />
        </div>
      )}

      <div className="resident-delivery-card-panel-3">
        {delivery.visit === 'ARRIVED' ? (
          <>
            <p className="resident-delivery-card-service-provider-has-arrived-text">
              <Bell className="resident-delivery-card-size-bell" /> Service provider has arrived
            </p>
            <div className="resident-delivery-card-grid">
              <button
                onClick={(event) => onApprove(delivery, event)}
                className="resident-delivery-card-ok-button"
              >
                <CheckCircle2 className="resident-delivery-card-size-bell" /> OK
              </button>
              <button
                onClick={(event) => onDecline(delivery, event)}
                className="resident-delivery-card-ok-button"
              >
                <XCircle className="resident-delivery-card-size-bell" /> Decline
              </button>
            </div>
          </>
        ) : delivery.visit === 'ON_THE_WAY' ? (
          <p className="resident-delivery-card-visitor-is-on-the-way-text">
            <Navigation className="resident-delivery-card-size-bell" /> Visitor is on the way
          </p>
        ) : (
          <p className="resident-delivery-card-text-4">
            Waiting for the visitor to start the trip
          </p>
        )}
      </div>
    </>
  );
}

export function ResidentDeliveryCard({
  delivery,
  index,
  isToday,
  products,
  selectedDate,
  selectedDateText,
  timeRange,
  outOfStation,
  onOpen,
  onSaveNote,
  onApprove,
  onDecline,
}) {
  function openLiveDelivery() {
    if (delivery.visit !== 'ARRIVED') {
      onOpen(delivery);
    }
  }

  const liveLabel = LIVE_LABELS[delivery.visit];
  if (liveLabel) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={openLiveDelivery}
        className="resident-delivery-card-panel-4"
      >
        <LiveDeliveryDetails
          delivery={delivery}
          label={liveLabel}
          isToday={isToday}
          products={products}
          selectedDateText={selectedDateText}
          timeRange={timeRange}
          onSaveNote={onSaveNote}
          onApprove={onApprove}
          onDecline={onDecline}
        />
      </motion.div>
    );
  }

  const isDelayed = delivery.visit === 'DELAYED';
  const badge = STATUS_BADGES[delivery.visit] ?? UPCOMING_BADGE;
  let decision = null;
  if (outOfStation.active) {
    for (const serviceDecision of outOfStation.serviceDecisions) {
      if (serviceDecision.subscriptionId === delivery.id && serviceDecision.date === selectedDate) {
        decision = serviceDecision;
        break;
      }
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`resident-delivery-card-panel-5 ${
        isDelayed ? 'resident-delivery-card-panel-isdelayed' : 'resident-delivery-card-panel-not-isdelayed'
      }`}
    >
      <div onClick={() => onOpen(delivery)} className="resident-delivery-card-panel-6">
        <div className="resident-delivery-card-row-4">
          <Initials name={delivery.visitorName} className="resident-delivery-card-size-initials" />
          <div className="resident-delivery-card-panel-7">
            <div className="resident-delivery-card-row-5">
              <div>
                <h3 className="resident-delivery-card-heading">{delivery.serviceType}</h3>
                <p className="resident-delivery-card-text-5">{delivery.visitorName}</p>
              </div>
              <Badge className={`resident-delivery-card-badge ${badge.color}`}>{badge.label}</Badge>
            </div>

            <DeliveryCoverage decision={decision} />

            {products && <p className="resident-delivery-card-text-6">{products}</p>}
            {!outOfStation.active && (
              <div
                className={`resident-delivery-card-row-6 ${
                  isDelayed ? 'resident-delivery-card-panel-isdelayed-2' : 'resident-delivery-card-panel-not-isdelayed-2'
                }`}
              >
                <Clock className="resident-delivery-card-size-clock" />
                <span className="resident-delivery-card-label-4">
                  {selectedDateText} • {timeRange}
                </span>
              </div>
            )}
          </div>
          <ChevronRight className="resident-delivery-card-size-chevronright" />
        </div>
      </div>
    </motion.div>
  );
}
