'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { serviceDayDate } from '../../../../lib/serviceDayChanges';
import './ServiceDayEditor.css';

export function ServiceDayEditor({ subscription, date, changes, onSend }) {
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [isSkipped, setIsSkipped] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = changes.some((change) => String(change.subscriptionId) === String(subscription.id)
    && serviceDayDate(change) === date && change.status === 'PENDING');

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSend(subscription.id, date, {
        quantity: !isSkipped && quantity ? Number(quantity) : undefined,
        notes: notes.trim() || undefined,
        isSkipped,
      });
      setQuantity('');
      setNotes('');
      toast.success('Change request sent to your visitor');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (pending) return <p role="status" className="service-day-editor-waiting-for-to-respond-text">Waiting for {subscription.visitorName} to respond.</p>;

  return (
    <form onSubmit={submit} className="service-day-editor-form">
      <label className="service-day-editor-skip-this-delivery-label">
        <input type="checkbox" checked={isSkipped} onChange={(event) => setIsSkipped(event.target.checked)} />
        Skip this delivery
      </label>
      {!isSkipped && (
        <label className="service-day-editor-delivery-quantity-label">
          Delivery quantity
          <input className="service-day-editor-number-field" type="number" min="0.01" max="9999" step="0.01"
            value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
      )}
      <label className="service-day-editor-delivery-quantity-label">
        Notes for your visitor
        <textarea className="service-day-editor-number-field" maxLength={255} value={notes}
          onChange={(event) => setNotes(event.target.value)} />
      </label>
      <button type="submit" className="service-day-editor-submit-button"
        disabled={saving || (!isSkipped && !quantity && !notes.trim())}>
        {saving ? 'Sending…' : 'Request delivery change'}
      </button>
    </form>
  );
}
