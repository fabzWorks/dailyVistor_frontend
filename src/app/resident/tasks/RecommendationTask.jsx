'use client';

import { RecommendVisitor } from '../home/RecommendVisitor';
import { ResidentTaskCard } from './ResidentTaskCard';

export function RecommendationTask({ applied, onToggle, residentId, neighbours }) {
  return (
    <ResidentTaskCard
      title="Neighbour Recommendation"
      description="Highly rated visitor ko linked neighbour ya friend ke saath share karein."
      applied={applied}
      onToggle={() => onToggle?.(!applied)}
      buttonText={applied ? 'End Recommendation' : 'Apply Recommendation'}
    >
      <RecommendVisitor residentId={residentId} neighbours={neighbours} />
    </ResidentTaskCard>
  );
}
