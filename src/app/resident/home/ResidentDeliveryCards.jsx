import { Badge, Button } from '@/global/components';
import { Sparkles } from 'lucide-react';
import { CurrentDelivery } from './CurrentDelivery';
import { UpcomingDelivery } from './UpcomingDelivery';
import './ResidentHomeDeliveries.css';
export function DayDeliveries({ isPast, visibleDeliveries, activeSubscriptions, selectedDay, selectedDateText, onRequestService, selectedDateKey, isToday, getProductText, getTimeRange, outOfStation, handleSubscriptionClick, onSaveNote, handleApproveArrival, handleDeclineArrival, onOpenRating }) {
  return (
    <div>
        <div className="resident-home-deliveries-row">
          <h2 className="resident-home-deliveries-heading">{isPast ? 'Past Deliveries' : 'Upcoming Deliveries'}</h2>
          {/* Child props go to Badge (src/global/components/common/common.jsx). */}
          <Badge className="resident-home-deliveries-services-badge">{visibleDeliveries.length} Services</Badge>
        </div>

        {activeSubscriptions.length > 0 && visibleDeliveries.length === 0 ? (
          <div className="resident-home-deliveries-no-deliveries-on-panel">
            No deliveries on {selectedDay}, {selectedDateText}.
          </div>
        ) : activeSubscriptions.length === 0 ? (
          <div className="resident-home-deliveries-panel">
            <div className="resident-home-deliveries-row-2">
              {/* Child props go to Sparkles (lucide-react). */}
              <Sparkles className="resident-home-deliveries-size-sparkles" />
            </div>
            <h3 className="resident-home-deliveries-no-upcoming-deliveries-heading">No Upcoming Deliveries</h3>
            <p className="resident-home-deliveries-start-by-requesting-a-service-text">Start by requesting a service</p>
            {/* Child props go to Button (src/global/components/common/common.jsx). */}
            <Button onClick={() => onRequestService('New')} className="resident-home-deliveries-request-service-button">
              Request Service
            </Button>
          </div>
        ) : (
          <div className="resident-home-deliveries-grid">
            {visibleDeliveries.map((delivery, index) => (
              // Child props go to ResidentDeliveryCard (ResidentHomeDeliveries.jsx).
              <ResidentDeliveryCard
                key={`${delivery.id}-${selectedDateKey}`}
                delivery={delivery}
                index={index}
                isToday={isToday}
                products={getProductText(delivery)}
                selectedDate={selectedDateKey}
                selectedDateText={selectedDateText}
                timeRange={getTimeRange(delivery)}
                outOfStation={outOfStation}
                onOpen={handleSubscriptionClick}
                onSaveNote={onSaveNote}
                onApprove={handleApproveArrival}
                onDecline={handleDeclineArrival}
                onOpenRating={onOpenRating}
              />
            ))}
          </div>
        )}
      </div>
  );
}

const LIVE_LABELS = { STARTED: 'Time started', ON_THE_WAY: 'On the way', ARRIVED: 'Arrived' };

function ResidentDeliveryCard(props) {
  if (LIVE_LABELS[props.delivery.visit]) return <CurrentDelivery {...props} />;
  return <UpcomingDelivery {...props} />;
}

