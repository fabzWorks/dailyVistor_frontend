import { Badge, Initials } from '@/global/components';
import { AlertTriangle, ArrowRight, Clock, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
const STATUS_BADGES = {
  COMPLETED: { label: 'Completed', color: 'resident-delivery-card-status-badges-color' },
  DECLINED: { label: 'Declined', color: 'resident-delivery-card-status-badges-color-2' },
  DELAYED: { label: 'Delayed', color: 'resident-delivery-card-status-badges-color-3' },
  LOADING: { label: 'Checking...', color: 'resident-delivery-card-status-badges-color-4' },
};
const UPCOMING_BADGE = { label: 'Upcoming', color: 'resident-delivery-card-upcoming-badge-color' };

// Parent props come from ResidentDeliveryCard (ResidentHomeDeliveries.jsx).
function DeliveryCoverage({ decision }) {
  if (!decision) {
    return null;
  }

  if (decision.action === 'late') {
    return <p className="resident-delivery-card-coverage-text">Later delivery approved</p>;
  }

  if (decision.action === 'alternate' && decision.coverageStatus !== 'ACCEPTED') {
    return <p className="resident-delivery-card-coverage-text">Coverage {(decision.coverageStatus || 'PENDING').toLowerCase()}</p>;
  }
  if (decision.action === 'alternate' && decision.neighbourName) {
    return (
      <div className="resident-delivery-card-row">
        {/* Child props go to ArrowRight (lucide-react). */}
        <ArrowRight className="resident-delivery-card-size-arrowright" />
        <span className="resident-delivery-card-label">
          â†’ {decision.neighbourName} Â· {decision.neighbourPhone}
        </span>
      </div>
    );
  }
  return (
    <div className="resident-delivery-card-row-2">
      {/* Child props go to AlertTriangle (lucide-react). */}
      <AlertTriangle className="resident-delivery-card-size-alerttriangle" />
      <span className="resident-delivery-card-service-paused-out-of-station-label">Service paused â€” out of station</span>
    </div>
  );
}

// Parent props come from ResidentDeliveryCard (ResidentHomeDeliveries.jsx).
export function UpcomingDelivery(props) {
  const { delivery, index, products, selectedDate, selectedDateText, timeRange, outOfStation, onOpen } = props;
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
    // Child props go to motion.div (motion/react).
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
          {/* Child props go to Initials (src/global/components/common/common.jsx). */}
          <Initials name={delivery.visitorName} className="resident-delivery-card-size-initials" />
          <div className="resident-delivery-card-panel-7">
            <div className="resident-delivery-card-row-5">
              <div>
                <h3 className="resident-delivery-card-heading">{delivery.serviceType}</h3>
                <p className="resident-delivery-card-text-5">{delivery.visitorName}</p>
                {delivery.visitorRatingCount > 0 && <p className="resident-delivery-card-rating">★ {delivery.visitorRating.toFixed(1)} / 5 average</p>}
              </div>
              {/* Child props go to Badge (src/global/components/common/common.jsx). */}
              <Badge className={`resident-delivery-card-badge ${badge.color}`}>{badge.label}</Badge>
              
            </div>

            {/* Child props go to DeliveryCoverage (ResidentHomeDeliveries.jsx). */}
            <DeliveryCoverage decision={decision} />
           

            {products && <p className="resident-delivery-card-text-6">{products}</p>}
            {(!outOfStation.active || decision?.action === 'late') && (
              <div
                className={`resident-delivery-card-row-6 ${
                  isDelayed ? 'resident-delivery-card-panel-isdelayed-2' : 'resident-delivery-card-panel-not-isdelayed-2'
                }`}
              >
                {/* Child props go to Clock (lucide-react). */}
                <Clock className="resident-delivery-card-size-clock" />
                <span className="resident-delivery-card-label-4">
                  {selectedDateText} â€¢ {timeRange}
                </span>
              </div>
            )}
          </div>
          {/* Child props go to ChevronRight (lucide-react). */}
          <ChevronRight className="resident-delivery-card-size-chevronright" />
        </div>
      </div>
    </motion.div>
  );
}
