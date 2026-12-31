import { Clock, MapPin } from 'lucide-react';
import { time12 } from '../../../lib/deliveryTime';
import { ResidentInstruction } from './ResidentInstruction';

export function DeliveryTimeline({ rows, timeline, weekdayName, selectedKey, distanceText, statusOf, productText }) {
  return (
    <section>
      <h2 className="visitor-home-current-task-heading">{weekdayName}&apos;s Timeline</h2>
      {rows.length === 0 ? (
        <div className="visitor-home-no-deliveries-on-panel">No deliveries on {weekdayName}.</div>
      ) : timeline.length === 0 ? (
        <p className="visitor-home-no-other-deliveries-text">No other deliveries.</p>
      ) : (
        <div className="visitor-home-panel-11">
          {timeline.map(({ delivery, phase, distanceM }) => {
            const status = statusOf(phase);
            const distance = distanceText(distanceM);
            return (
              <div key={`${delivery.subscriptionId}-${selectedKey}`}>
                <div className="visitor-home-row-10">
                  <span className="visitor-home-label-13"><span className="visitor-home-label-14" />{time12(delivery.visitTime)}</span>
                  <span className="visitor-home-label-15">{delivery.serviceName}</span>
                </div>
                <div className="visitor-home-panel-12">
                  <div className="visitor-home-row-11">
                    <p className="visitor-home-text-8">{delivery.residentName || 'Resident'}</p>
                    {distance ? (
                      <span className="visitor-home-label-16"><MapPin className="visitor-home-size-mappin" />{distance}</span>
                    ) : (
                      <span className={`visitor-home-label-17 ${status.cls}`}>{status.text}</span>
                    )}
                  </div>
                  {productText(delivery) && <p className="visitor-home-text-9">{productText(delivery)}</p>}
                  <p className="visitor-home-text-10"><MapPin className="visitor-home-size-mappin-3" />{delivery.residentAddress || 'Address not added'}</p>
                  <div className="visitor-home-row-12">
                    <p className="visitor-home-text-11"><Clock className="visitor-home-size-mappin" />{time12(delivery.visitTime)} - {time12(delivery.visitEndTime)}</p>
                    {distance && <span className={`visitor-home-label-18 ${status.cls}`}>{status.text}</span>}
                  </div>
                  <ResidentInstruction note={delivery.residentNote} className="visitor-home-residentinstruction-2" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
