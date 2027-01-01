'use client';

import { ArrowLeft } from 'lucide-react';
import { SimpleAd } from './simple add';
import { SplitServiceVisi } from './splitserviceVisi';
import { ADDbyPackage } from './ADDbyPackage';

export function VisitorTasks({ onBack, ad, userId, subscriptions, onRefresh }) {
  return (
    <section className="visitor-app-panel" aria-labelledby="visitor-tasks-heading">
      <button
        type="button"
        onClick={onBack}
        className="dashboard-shell-button dashboard-shell-button-not-isactive"
      >
        <ArrowLeft aria-hidden="true" size={18} />
        Back to Home
      </button>
      <h1 id="visitor-tasks-heading" className="visitor-tasks-heading">Tasks</h1>
      <SimpleAd ad={ad} />
      <ADDbyPackage userId={userId} />
      <SplitServiceVisi userId={userId} subscriptions={subscriptions} onRefresh={onRefresh} />
    </section>
  );
}
