import { useState } from 'react';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { CheckCircle2, Navigation } from 'lucide-react';
import { time12 } from '../../../../lib/deliveryTime';
import { DeliveryInstruction } from '../DeliveryInstruction/DeliveryInstruction';
import './ArrivalAlertCard.css';

export const ArrivalAlertCard = ({ delivery, onSaveNote, onConfirm, index }) => {
  const [busy, setBusy] = useState(false);
  const visitor = delivery.providerName || 'Your visitor';
  const arrived = String(delivery.visitStatus).toUpperCase() === 'ARRIVED';

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm(delivery.subscriptionId);
      toast.success('Delivery completed');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Confirm nahi hui');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`arrival-alert-card-panel ${arrived ? 'arrival-alert-card-panel-arrived' : 'arrival-alert-card-panel-not-arrived'}`}
    >
      <div className="arrival-alert-card-row">
        <div
          className={`arrival-alert-card-row-2 ${arrived ? 'arrival-alert-card-panel-arrived-2' : 'arrival-alert-card-panel-not-arrived-2'}`}
        >
          <Navigation className={`arrival-alert-card-size-navigation ${arrived ? 'arrival-alert-card-navigation-arrived' : 'arrival-alert-card-navigation-not-arrived'}`} />
        </div>
        <div className="arrival-alert-card-panel-2">
          <p className="arrival-alert-card-text">{arrived ? `${visitor} has arrived` : `${visitor} is on the way`}</p>
          <p className="arrival-alert-card-text-2">
            {delivery.serviceName} · {time12(delivery.visitTime)} – {time12(delivery.visitEndTime)}
          </p>
        </div>
      </div>

      {arrived && (
        <button
          onClick={confirm}
          disabled={busy}
          className="arrival-alert-card-ok-delivery-received-button"
        >
          <CheckCircle2 className="arrival-alert-card-size-checkcircle2" /> OK - delivery received
        </button>
      )}

      <div className="arrival-alert-card-panel-3">
        <DeliveryInstruction delivery={delivery} onSaveNote={onSaveNote} disabled={busy} />
      </div>
    </motion.div>
  );
};
