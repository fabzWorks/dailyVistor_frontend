import { Badge, Button } from '@/global/components';
import { Sparkles } from 'lucide-react';
import { ResidentDeliveryCard } from '../ResidentDeliveryCard/ResidentDeliveryCard';
import './ResidentHomeDeliveries.css';

export function ResidentHomeDeliveries({ isPast, visibleDeliveries, activeSubscriptions, selectedDay, selectedDateText, onRequestService, selectedDateKey, isToday, getProductText, getTimeRange, outOfStation, handleSubscriptionClick, onSaveNote, handleApproveArrival, handleDeclineArrival }) {
  return (
    <div>
        <div className="resident-home-deliveries-row">
          <h2 className="resident-home-deliveries-heading">{isPast ? 'Past Deliveries' : 'Upcoming Deliveries'}</h2>
          <Badge className="resident-home-deliveries-services-badge">{visibleDeliveries.length} Services</Badge>
        </div>

        {activeSubscriptions.length > 0 && visibleDeliveries.length === 0 ? (
          <div className="resident-home-deliveries-no-deliveries-on-panel">
            No deliveries on {selectedDay}, {selectedDateText}.
          </div>
        ) : activeSubscriptions.length === 0 ? (
          <div className="resident-home-deliveries-panel">
            <div className="resident-home-deliveries-row-2">
              <Sparkles className="resident-home-deliveries-size-sparkles" />
            </div>
            <h3 className="resident-home-deliveries-no-upcoming-deliveries-heading">No Upcoming Deliveries</h3>
            <p className="resident-home-deliveries-start-by-requesting-a-service-text">Start by requesting a service</p>
            <Button onClick={() => onRequestService('New')} className="resident-home-deliveries-request-service-button">
              Request Service
            </Button>
          </div>
        ) : (
          <div className="resident-home-deliveries-grid">
            {visibleDeliveries.map((delivery, index) => (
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
              />
            ))}
          </div>
        )}
      </div>
  );
}
