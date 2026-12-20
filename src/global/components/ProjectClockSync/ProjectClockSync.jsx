'use client';

import { useEffect } from 'react';
import axios from '../../../lib/axios';
import { notifyProjectClock, updateProjectClock } from '../../../lib/projectClock';

export function ProjectClockSync() {
  useEffect(() => {
    const controller = new AbortController();
    let requestInProgress = false;
    async function syncClock() {
      if (requestInProgress) return;
      requestInProgress = true;
      const startedAt = performance.now();
      try {
        const reading = await axios.get('/project-clock', {
          signal: controller.signal
        });
        if (!controller.signal.aborted) updateProjectClock(reading, (startedAt + performance.now()) / 2, startedAt);
      } catch {
        if (!controller.signal.aborted) updateProjectClock(null, performance.now(), startedAt);
      } finally {
        requestInProgress = false;
      }
    }

    syncClock();
    const syncTimer = setInterval(syncClock, 5000);
    const displayTimer = setInterval(notifyProjectClock, 1000);
    window.addEventListener('focus', syncClock);
    return () => {
      controller.abort();
      clearInterval(syncTimer);
      clearInterval(displayTimer);
      window.removeEventListener('focus', syncClock);
    };
  }, []);

  return null;
}
