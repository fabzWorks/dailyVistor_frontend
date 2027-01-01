import { Clock, Package, Bell, CheckCircle2, XCircle, Navigation } from 'lucide-react';
import { motion } from 'motion/react';
import { DeliveryInstruction } from './DeliveryInstruction';

const LIVE_LABELS = { STARTED: 'Time started', ON_THE_WAY: 'On the way', ARRIVED: 'Arrived' };
function LiveDeliveryDetails({ delivery, label, isToday, products, selectedDateText, timeRange, onSaveNote, onApprove, onDecline, onOpenRating }) {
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
        {delivery.visitorRatingCount > 0 && <p className="resident-delivery-card-rating">★ {delivery.visitorRating.toFixed(1)} / 5 average</p>}
      {products && <p className="resident-delivery-card-text-2">{products}</p>}
      <div className="resident-delivery-card-panel">
        <p className="resident-delivery-card-text-3">
          {/* Child props go to Clock (lucide-react). */}
          <Clock className="resident-delivery-card-size-clock" />
          {selectedDateText} â€¢ {timeRange}
        </p>
        <p className="resident-delivery-card-text-3">
          {/* Child props go to Package (lucide-react). */}
          <Package className="resident-delivery-card-size-clock" />
          {delivery.serviceType}
        </p>
      </div>

      {liveDelivery && !liveDelivery.isSkipped && (
        <div className="resident-delivery-card-panel-2" onClick={(event) => event.stopPropagation()}>
          {/* Child props go to DeliveryInstruction (ResidentHomeDeliveries.jsx). */}
          <DeliveryInstruction
            key={`${liveDelivery.subscriptionId}-${liveDelivery.attendanceDate}`}
            delivery={liveDelivery}
            onSaveNote={onSaveNote}
          />
        </div>
      )}
      

      {['APPROVED', 'COMPLETED', 'APPROVED_LATE'].includes(String(delivery.visitStatus ?? delivery.visit).toUpperCase()) && (
        <button
          type="button"
          className="resident-delivery-card-rating-button"
          onClick={(event) => {
            event.stopPropagation();
            onOpenRating?.(delivery);
          }}
        >
          Rating
        </button>
      )}

      <div className="resident-delivery-card-panel-3">
        {delivery.visit === 'ARRIVED' ? (
          <>
            <p className="resident-delivery-card-service-provider-has-arrived-text">
              {/* Child props go to Bell (lucide-react). */}
              <Bell className="resident-delivery-card-size-bell" /> Service provider has arrived
            </p>
            
            <div className="resident-delivery-card-grid">
              <button
                onClick={(event) => onApprove(delivery, event)}
                className="resident-delivery-card-ok-button"
              >
                {/* Child props go to CheckCircle2 (lucide-react). */}
                <CheckCircle2 className="resident-delivery-card-size-bell" /> OK
              </button>
              <button
                onClick={(event) => onDecline(delivery, event)}
                className="resident-delivery-card-ok-button"
              >
                {/* Child props go to XCircle (lucide-react). */}
                <XCircle className="resident-delivery-card-size-bell" /> Decline
              </button>
            </div>
          </>
        ) : delivery.visit === 'ON_THE_WAY' ? (
          <p className="resident-delivery-card-visitor-is-on-the-way-text">
            {/* Child props go to Navigation (lucide-react). */}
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

// Parent props come from DayDeliveries (ResidentHomeDeliveries.jsx).
export function CurrentDelivery(props) {
  const { delivery, index, isToday, products, selectedDateText, timeRange, onSaveNote, onApprove, onDecline, onOpenRating, onOpen } = props;
  const label = LIVE_LABELS[delivery.visit];
  function openLiveDelivery() {
    if (delivery.visit !== 'ARRIVED') onOpen(delivery);
  }
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} onClick={openLiveDelivery} className="resident-delivery-card-panel-4">
      <LiveDeliveryDetails delivery={delivery} label={label} isToday={isToday} products={products} selectedDateText={selectedDateText} timeRange={timeRange} onSaveNote={onSaveNote} onApprove={onApprove} onDecline={onDecline} onOpenRating={onOpenRating} />
    </motion.div>
  );
}

