'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import { ResidentTaskCard } from './ResidentTaskCard';

export function RatingAdTask({ applied, result, onApplied }) {
  const [saving, setSaving] = useState(false);

  async function toggle() {
    setSaving(true);
    try {
      if (applied) {
        const result = await axios.delete('/ratingadvertisement/top-rated-visitor');
        onApplied?.(false);
        toast.success(result?.message || 'Top-rated visitor ka ad band kar diya.');
      } else {
        const result = await axios.post('/ratingadvertisement/top-rated-visitor');
        onApplied?.(result.active, result);
        toast.success(result?.message || 'Top-rated visitor ka ad residents ko bhej diya.');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Rating advertisement apply nahi hui.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ResidentTaskCard
      title="Top Visitor Advertisement"
      description="Har resident ko uske area mein service dene wale sab se achi average rating ke visitor ka ad dikhayein."
      applied={applied}
      onToggle={toggle}
      disabled={saving}
      buttonText="ratingadd"
    >
      <p role="status">{result?.message || 'Top Visitor Advertisement active hai.'}</p>
      {result?.notifiedCount > 0 && <p>{result.notifiedCount} residents matched with {result.providerCount ?? 1} top-rated visitor(s).</p>}
      <p>Ad band karne ke liye ratingadd dobara dabayein.</p>
    </ResidentTaskCard>
  );
}
