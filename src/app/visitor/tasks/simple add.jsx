'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import { Button } from '@/global/components';

export function useSimpleAd(userId, leaving) {
  const [ad, setAd] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const endpoint = `/simple-ad/${userId}`;

  useEffect(() => {
    if (!userId || leaving) return;
    const controller = new AbortController();
    axios.get(endpoint, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setAd(result); })
      .catch((error) => { if (!controller.signal.aborted) setMessage(error.message); });
    return () => controller.abort();
  }, [endpoint, leaving, userId]);

  async function toggle() {
    if (busy || leaving || !ad?.canRun) return;
    setBusy(true);
    try {
      const result = await axios.put(endpoint, { active: !ad.active });
      setAd(result);
      setMessage(result.message);
      toast.success(result.message);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  }

  return { active: Boolean(!leaving && ad?.active), available: !leaving && Boolean(ad?.canRun), busy, message, toggle };
}

export function SimpleAd({ ad }) {
  return (
    <section className="visitor-home-row" aria-label="Visitor advertisement">
      <Button type="button" aria-pressed={ad.active} disabled={ad.busy || !ad.available} onClick={ad.toggle}>
        simple add
      </Button>
      <small role="status">
        {ad.busy ? 'Saving…' : ad.active ? 'Running. Click again to stop.' : ad.message || (ad.available ? 'Run an ad in your service radius.' : '')}
      </small>
    </section>
  );
}
