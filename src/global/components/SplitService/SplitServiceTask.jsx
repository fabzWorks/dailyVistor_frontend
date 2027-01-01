'use client';

import { useEffect, useId, useState } from 'react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import { expandDays } from '@/lib/communityMappers';
import { projectDateKey } from '@/lib/projectClock';
import './SplitService.css';

export function SplitServiceTask({ userId, subscriptions = [], onRefresh, visitor = false }) {
  const detailsId = useId();
  const [open, setOpen] = useState(false);
  const [subscriptionId, setSubscriptionId] = useState('');
  const [date, setDate] = useState('');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [options, setOptions] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const services = subscriptions.filter((item) => item.status === 'Active');
  const service = services.find((item) => item.id === subscriptionId);
  const firstDate = [projectDateKey(), service?.startDate ?? ''].sort().at(-1);
  const day = date && new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' });
  const days = service?.groups?.length ? service.groups.flatMap((group) => group.days) : expandDays(service?.schedule);
  const dateAvailable = Boolean(date && date >= firstDate && days.includes(day));

  useEffect(() => {
    if (!open || !subscriptionId || !userId) return;
    const controller = new AbortController();
    axios.get(`/split-service/options/${subscriptionId}`, { params: { userId }, signal: controller.signal })
      .then(setOptions)
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message);
      });
    return () => controller.abort();
  }, [open, subscriptionId, userId, retry]);

  function selectService(id) {
    setSubscriptionId(id);
    setFirst('');
    setSecond('');
    setOptions(null);
    setLoadError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !first || !second || first === second || !dateAvailable) return;
    setBusy(true);
    try {
      const result = await axios.post('/split-service', {
        userId: Number(userId), subscriptionId: Number(subscriptionId), serviceDate: date,
        firstNeighbourId: Number(first), secondNeighbourId: Number(second),
      });
      toast.success(result.message);
      setOpen(false);
      selectService('');
      setDate('');
      void onRefresh?.();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="split-service-task">
      <div className="split-service-task-header">
        <div>
          <h2>Split Service</h2>
          <p>Send one delivery to two neighbours while {visitor ? 'the resident is' : 'you are'} away.</p>
        </div>
        <button type="button" className="dashboard-shell-button dashboard-shell-button-not-isactive"
          aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(!open)}>
          Split Service
        </button>
      </div>
      <div id={detailsId} hidden={!open}>
        {open && (services.length === 0 ? <p>No active services to split.</p> : (
          <form className="split-service-form" onSubmit={submit}>
            <label>
              Service
              <select required value={subscriptionId} onChange={(event) => selectService(event.target.value)}>
                <option value="">Choose a service</option>
                {services.map((item) => (
                  <option key={item.id} value={item.id}>{item.serviceType} · {visitor ? item.residentName : item.visitorName}</option>
                ))}
              </select>
            </label>
            {service && (
              <>
                <label>Delivery date
                  <input type="date" required min={firstDate} value={date} onChange={(event) => setDate(event.target.value)} />
                </label>
                {date && !dateAvailable && <p role="status">Choose a scheduled delivery date ({[...new Set(days)].join(', ')}).</p>}
                {loadError ? (
                  <div role="alert">
                    <p>{loadError}</p>
                    <button type="button" onClick={() => { setLoadError(''); setRetry(retry + 1); }}>Retry</button>
                  </div>
                ) : !options ? <p role="status">Loading connected neighbours…</p> : options.length < 2 ? (
                  <p>Two connected neighbours with saved delivery addresses are needed.</p>
                ) : (
                  <>
                    <label>First neighbour · 50%
                      <select required value={first} onChange={(event) => setFirst(event.target.value)}>
                        <option value="">Choose first neighbour</option>
                        {options.map((item) => <option key={item.userId} value={item.userId} disabled={String(item.userId) === second}>{item.name} · {item.address}</option>)}
                      </select>
                    </label>
                    <label>Second neighbour · 50%
                      <select required value={second} onChange={(event) => setSecond(event.target.value)}>
                        <option value="">Choose second neighbour</option>
                        {options.map((item) => <option key={item.userId} value={item.userId} disabled={String(item.userId) === first}>{item.name} · {item.address}</option>)}
                      </select>
                    </label>
                    <p>The delivery is held until both neighbours and the visitor approve. A rejection skips the delivery.</p>
                    <button type="submit" className="dashboard-shell-button dashboard-shell-button-not-isactive"
                      disabled={busy || !dateAvailable || !first || !second}>
                      {busy ? 'Sending…' : 'Send Split Request'}
                    </button>
                  </>
                )}
              </>
            )}
          </form>
        ))}
      </div>
    </section>
  );
}
