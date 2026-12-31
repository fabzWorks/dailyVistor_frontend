'use client';

import Link from 'next/link';
import './error.css';

// Parent props come from the Next.js App Router error boundary (retry).
export default function AppError({ retry }) {
  return (
    <main className="app-error">
      <section className="app-error-card" role="alert">
        <h1>This screen could not load</h1>
        <p>Try opening the screen again.</p>
        <div className="app-error-actions">
          <button type="button" onClick={() => retry()}>Try again</button>
          {/* Child props go to Link (next/link). */}
          <Link href="/">Go home</Link>
        </div>
      </section>
    </main>
  );
}
