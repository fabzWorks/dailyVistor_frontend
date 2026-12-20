import { CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@/global/components';
import './RequestSent.css';

export function RequestSent({ onClose }) {
  return (
    <div className="request-sent-column">
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="request-sent-row"
      >
        <CheckCircle2 className="request-sent-size-checkcircle2" />
      </motion.div>
      <h2 className="request-sent-request-sent-heading">Request Sent!</h2>
      <p className="request-sent-text">
        Your subscription request has been sent. You will be notified when the provider accepts.
      </p>
      <Button onClick={onClose} className="request-sent-size-back-to-home-button">
        Back to Home
      </Button>
    </div>
  );
}
