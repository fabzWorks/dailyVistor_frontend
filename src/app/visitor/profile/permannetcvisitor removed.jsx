'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import { parseProjectTimestamp } from '@/lib/projectClock';
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger } from '@/global/components';

const departureDate = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Karachi',
});

export function useVisitorDeparture(userId, onClosed) {
  const [departure, setDeparture] = useState(null);
  const endpoint = `/subscriptions/provider-departure/${userId}`;
  const refresh = useCallback(async (signal) => {
    if (!userId) return;
    const result = await axios.get(endpoint, { signal });
    if (!signal?.aborted) setDeparture(result);
  }, [endpoint, userId]);

  useEffect(() => {
    const controller = new AbortController();
    const poll = () => void refresh(controller.signal).catch(() => {});
    poll();
    const interval = window.setInterval(poll, 5000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [refresh]);

  useEffect(() => {
    if (departure?.closedAt) {
      toast.info('Your visitor account has been permanently closed.');
      onClosed?.();
    }
  }, [departure?.closedAt, onClosed]);

  return { departure, endpoint, refresh };
}

export function PermanentVisitorRemoval({ accountRemoval }) {
  const { departure, endpoint, refresh } = accountRemoval;
  const [dialog, setDialog] = useState(null);
  const [password, setPassword] = useState('');
  const [replacementProviderId, setReplacementProviderId] = useState('');
  const [busy, setBusy] = useState(false);
  const recommending = dialog === 'recommendation';

  function openDialog(action) {
    setPassword('');
    setReplacementProviderId('');
    setDialog(action);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !password.trim() || (recommending && !replacementProviderId)) return;
    setBusy(true);
    try {
      const result = recommending
        ? await axios.post(`${endpoint}/recommendation`, { password, replacementProviderId: Number(replacementProviderId) })
        : await axios.post(endpoint, { password });
      openDialog(null);
      toast.success(result.message);
      await refresh().catch(() => {});
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  }

  const notice = departure?.noticeEndsAt;
  const canChoose = departure?.canRecommend && departure.coworkers.length > 0;

  return (
    <section className="visitor-removal-card" aria-label="Permanent account removal">
      <Drawer open={Boolean(dialog)} dismissible={!busy} onOpenChange={(open) => openDialog(open ? (notice ? 'recommendation' : 'removal') : null)}>
        {notice ? (
          <>
            <h2>Account removal scheduled</h2>
            <p role="status">
              {departure.noticeOpen
                ? `Your visits will end by ${departureDate.format(parseProjectTimestamp(notice))} (Pakistan time). Your account will close after the notice and final payments.`
                : 'Your notice period has ended. Complete any outstanding payments from Schedule to close your account.'}
            </p>
            {departure.recommendationSent && <p>Your coworker recommendation was sent to your residents.</p>}
            {canChoose && (
              <DrawerTrigger asChild>
                <button type="button" className="visitor-removal-action">Recommend a coworker (optional)</button>
              </DrawerTrigger>
            )}
            {departure.canRecommend && !canChoose && <p>No available coworker offers your service.</p>}
          </>
        ) : (
          <DrawerTrigger asChild>
            <button type="button" className="visitor-removal-action visitor-removal-danger" disabled={!departure}>
              Delete your account permanently
            </button>
          </DrawerTrigger>
        )}

        <DrawerContent>
          <form onSubmit={submit}>
            <DrawerHeader>
              <DrawerTitle>{recommending ? 'Recommend a coworker' : 'Delete your account permanently?'}</DrawerTitle>
              <DrawerDescription>
                {recommending
                  ? 'Your current residents will receive this coworker’s details and can choose whether to subscribe.'
                  : 'You can leave after a three-day notice. Your residents will be notified immediately. Settle any outstanding payments to finish closing your account.'}
              </DrawerDescription>
              {recommending && (
                <label className="visitor-removal-field">
                  Coworker
                  <select required value={replacementProviderId} disabled={busy} onChange={(event) => setReplacementProviderId(event.target.value)}>
                    <option value="">Choose a coworker</option>
                    {departure?.coworkers.map((coworker) => (
                      <option key={coworker.providerId} value={coworker.providerId}>{coworker.providerName}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="visitor-removal-field">
                Current password
                <input type="password" autoComplete="current-password" required value={password} disabled={busy}
                  onChange={(event) => setPassword(event.target.value)} />
              </label>
            </DrawerHeader>
            <DrawerFooter>
              <button type="submit" className="visitor-removal-action" disabled={busy}>
                {busy ? 'Saving…' : recommending ? 'Send recommendation' : 'Schedule permanent removal'}
              </button>
              <button type="button" className="visitor-removal-action" disabled={busy} onClick={() => openDialog(null)}>Go back</button>
            </DrawerFooter>
          </form>
        </DrawerContent>
      </Drawer>
    </section>
  );
}
