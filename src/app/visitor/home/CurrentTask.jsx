import { CheckCircle2, Clock, Loader2, MapPin, Navigation, Package } from 'lucide-react';
import { time12 } from '../../../lib/deliveryTime';
import { ResidentInstruction } from './ResidentInstruction';

export function CurrentTask({ currentTask, todayStart, distanceText, productText, busy, run, onNavigate, onArrived }) {
  if (!currentTask) return null;
  const { delivery: current, phase, distanceM } = currentTask;
  const dist = distanceText(distanceM);

  return (
    <section>
      <h2 className="visitor-home-current-task-heading">Current Task</h2>
      <div className="visitor-home-panel-8">
        <div className="visitor-home-row-8">
          <span className="visitor-home-next-delivery-label">Next Delivery</span>
          <span className="visitor-home-label-11">{time12(current.visitTime)}</span>
        </div>
        <div className="visitor-home-row-9">
          <p className="visitor-home-text-5">{current.residentName || 'Resident'}</p>
          {dist && <span className="visitor-home-label-12"><MapPin className="visitor-home-size-mappin" />{dist}</span>}
        </div>
        {productText(current) && <p className="visitor-home-text-6">{productText(current)}</p>}
        <div className="visitor-home-panel-9">
          <p className="visitor-home-text-7"><MapPin className="visitor-home-size-mappin-2" /><span>{current.residentAddress || 'Address not added'}</span></p>
          <p className="visitor-home-row-3">
            <Clock className="visitor-home-size-clock" />
            {todayStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · {time12(current.visitTime)} - {time12(current.visitEndTime)}
          </p>
          <p className="visitor-home-row-3"><Package className="visitor-home-size-clock" />{current.serviceName}</p>
        </div>
        <ResidentInstruction note={current.residentNote} className="visitor-home-residentinstruction" />
        <div className="visitor-home-panel-10">
          {phase === 'arrived' ? (
            <p className="visitor-home-waiting-for-the-resident-s-ok-text"><Loader2 className="visitor-home-size-loader2" /> Waiting for the resident&apos;s OK...</p>
          ) : (
            <div className="visitor-home-grid">
              <button disabled={busy === current.subscriptionId} onClick={() => run(current.subscriptionId, () => onNavigate(current))} className="visitor-home-navigate-button">
                <Navigation className="visitor-home-size-navigation" /> Navigate
              </button>
              <button disabled={busy === current.subscriptionId} onClick={() => run(current.subscriptionId, () => onArrived(current))} className="visitor-home-navigate-button">
                <CheckCircle2 className="visitor-home-size-navigation" /> Mark Arrived
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
