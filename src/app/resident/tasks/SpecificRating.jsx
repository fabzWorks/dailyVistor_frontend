'use client';

import { useState } from 'react';
import { Star, X } from 'lucide-react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import './SpecificRating.css';

const ALL_CRITERIA = [
  ['timeRating', 'Time', 'Was the delivery on time?'],
  ['qualityRating', 'Quality', 'How was the product/service quality?'],
  ['quantityRating', 'Quantity', 'Was the delivered quantity correct?'],
  ['behaviourRating', 'Behaviour', 'How was the visitor’s behaviour?'],
];

function criteriaFor(delivery) {
  const service = String(delivery?.serviceName ?? '').toLowerCase();
  if (service.includes('garbage')) return ALL_CRITERIA.filter(([key]) => ['timeRating', 'behaviourRating'].includes(key));
  if (service.includes('newspaper')) return ALL_CRITERIA.filter(([key]) => ['timeRating', 'qualityRating', 'behaviourRating'].includes(key));
  return ALL_CRITERIA;
}

export default function SpecificRating({ delivery, residentUserId, providerId, onClose, onSubmitted }) {
  const criteria = criteriaFor(delivery);
  const [ratings, setRatings] = useState({ timeRating: 0, qualityRating: 0, quantityRating: 0, behaviourRating: 0 });
  const [review, setReview] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (criteria.some(([key]) => ratings[key] < 1)) {
      toast.error('Har category ki rating select karein.');
      return;
    }
    setSaving(true);
    try {
      const specificRatings = Object.fromEntries(criteria.map(([key]) => [key, ratings[key]]));
      await axios.post('/specificRating', {
        subscriptionId: Number(delivery.subscriptionId),
        providerId: Number(providerId ?? delivery.providerId),
        residentUserId: Number(residentUserId),
        serviceDate: String(delivery.attendanceDate).slice(0, 10),
        ...specificRatings,
        review: review.trim() || null,
      });
      toast.success('Aap ki rating submit ho gayi.');
      onSubmitted?.();
      onClose();
    } catch (error) {
      toast.error(error.message || 'Rating submit nahi hui.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="resident-rating-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}>
      <section className="resident-rating-dialog" role="dialog" aria-modal="true" aria-labelledby="resident-rating-title">
        <header className="resident-rating-header">
          <div>
            <h2 id="resident-rating-title">Rate your delivery</h2>
            <p>{delivery.providerName || 'Your visitor'} · {delivery.serviceName || 'Service'}</p>
          </div>
          <button type="button" className="resident-rating-close" onClick={onClose} disabled={saving} aria-label="Close rating">
            <X size={20} />
          </button>
        </header>

        <form onSubmit={submit}>
          <div className="resident-rating-criteria">
            {criteria.map(([key, label, hint]) => (
              <fieldset className="resident-rating-criterion" key={key}>
                <legend>{label}</legend>
                <p>{hint}</p>
                <div className="resident-rating-stars" role="group" aria-label={`${label} rating`}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button key={value} type="button" aria-label={`${value} stars for ${label}`} aria-pressed={ratings[key] === value}
                      onClick={() => setRatings((current) => ({ ...current, [key]: value }))}>
                      <Star size={25} fill={value <= ratings[key] ? '#f5a623' : 'transparent'} color={value <= ratings[key] ? '#f5a623' : '#94a3b8'} />
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <label className="resident-rating-review">
            Review (optional)
            <textarea value={review} onChange={(event) => setReview(event.target.value)} maxLength={255} rows={3} placeholder="Share a short note" />
          </label>
          <button type="submit" className="resident-rating-submit" disabled={saving}>
            {saving ? 'Submitting…' : 'Submit rating'}
          </button>
        </form>
      </section>
    </div>
  );
}

export function SpecificRatingTask({ applied, onApply }) {
  return (
    <section className="specific-rating-task-card">
      <div>
        <h2>Specific Rating</h2>
        <p>Delivery receive confirm karne ke baad service ke mutabiq rating popup dikhayega.</p>
      </div>
      <button type="button" onClick={onApply} disabled={applied}>
        {applied ? 'Specific Rating Applied' : 'Apply Specific Rating'}
      </button>
    </section>
  );
}
