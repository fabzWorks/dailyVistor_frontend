'use client';

import { ArrowLeft } from 'lucide-react';
import { SpecificRatingTask } from './SpecificRating';
import { RatingAdTask } from './ratingadd';
import { RecommendationTask } from './RecommendationTask';
import { SplitServiceRes } from './splitserviceRes';
import { TakeSerForNeighbour } from './takeserForNeighbour';

export function ResidentTasks({ specificRatingApplied, onApplySpecificRating, advertisement, onApplyAddrating, recommendationApplied, onToggleRecommendation, residentId, neighbours, subscriptions, onRefresh, onBack }) {
  return (
    <section className="resident-app-panel" aria-labelledby="resident-tasks-heading">
      <button type="button" onClick={onBack} className="dashboard-shell-button dashboard-shell-button-not-isactive">
        <ArrowLeft size={18} aria-hidden="true" /> Back to Home
      </button>
      <h1 id="resident-tasks-heading" className="resident-tasks-heading">Tasks</h1>
      <SpecificRatingTask applied={specificRatingApplied} onApply={onApplySpecificRating} />
      <RatingAdTask applied={Boolean(advertisement)} result={advertisement} onApplied={onApplyAddrating} />
      <RecommendationTask applied={recommendationApplied} onToggle={onToggleRecommendation} residentId={residentId} neighbours={neighbours} />
      <SplitServiceRes userId={residentId} subscriptions={subscriptions} onRefresh={onRefresh} />
      <TakeSerForNeighbour residentId={residentId} subscriptions={subscriptions} neighbours={neighbours} onSent={onRefresh} />
    </section>
  );
}
