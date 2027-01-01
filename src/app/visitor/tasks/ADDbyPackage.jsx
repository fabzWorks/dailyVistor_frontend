'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import { requestId } from '@/lib/requestId';
import { Button } from '@/global/components';
import './ADDbyPackage.css';

const endpoint = '/advertisement-packages';
const money = (amount) => `Rs. ${Number(amount).toLocaleString('en-PK')}`;
const searches = (count) => Number(count).toLocaleString('en-PK');

export function ADDbyPackage({ userId }) {
  const optionsId = useId();
  const [details, setDetails] = useState(null);
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const mutation = useRef(false);
  const revision = useRef(0);
  const purchaseAttempt = useRef(null);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    async function readPackages() {
      if (mutation.current) return;
      const version = revision.current;
      try {
        const result = await axios.get(endpoint, { signal: controller.signal });
        if (!controller.signal.aborted && revision.current === version) {
          setDetails(result);
          setMessage('');
        }
      } catch (error) {
        if (!controller.signal.aborted && revision.current === version) {
          setMessage(error.status === 401 ? 'Sign in again to manage advertisement packages.' : error.message);
          if (error.status === 401 || error.status === 403) setDetails(null);
        }
      }
    }
    void readPackages();
    const timer = window.setInterval(readPackages, 10000);
    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, [userId]);

  const campaign = details?.currentPackage;
  const canToggle = Boolean(campaign?.remaining > 0);
  const choice = details?.packages.find((item) => item.name === selection);

  async function updatePackages(action, success) {
    if (mutation.current) return;
    mutation.current = true;
    revision.current += 1;
    setBusy(true);
    setMessage('');
    try {
      const result = await action();
      setDetails(result);
      toast.success(success);
      return result;
    } catch (error) {
      const notice = error.status === 401 ? 'Sign in again to manage advertisement packages.' : error.message;
      setMessage(notice);
      toast.error(notice);
      return null;
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }

  async function toggle() {
    if (!canToggle) {
      setOpen((value) => !value);
      return;
    }
    const active = !campaign.active;
    await updatePackages(() => axios.put(`${endpoint}/${campaign.purchaseId}/active`, { active }),
      active ? 'Advertisement resumed.' : 'Advertisement paused.');
  }

  async function purchase(event) {
    event.preventDefault();
    if (!choice || canToggle || !details?.canRun || mutation.current) return;
    if (purchaseAttempt.current?.packageName !== choice.name)
      purchaseAttempt.current = { packageName: choice.name, purchaseKey: requestId() };
    const result = await updatePackages(() => axios.post(`${endpoint}/purchase`, purchaseAttempt.current),
      `${choice.name} package added to your account.`);
    if (result) {
      purchaseAttempt.current = null;
      setSelection('');
      setOpen(false);
    }
  }

  return (
    <section className="package-ad-task" aria-label="Advertisement packages">
      <div className="package-ad-header">
        <Button type="button" onClick={() => void toggle()} disabled={busy || !details?.canRun}
          aria-pressed={canToggle ? Boolean(campaign.active) : undefined}
          aria-expanded={canToggle ? undefined : open} aria-controls={canToggle ? undefined : optionsId}>
          ADDbyPackage
        </Button>
        {campaign ? (
          <p role="status">
            {campaign.packageName} · {campaign.remaining === 0 ? 'Exhausted' : campaign.active ? 'Active' : 'Paused'}
          </p>
        ) : details?.canRun && <p>Feature your service in nearby searches.</p>}
      </div>
      {message && <p role="alert">{message}</p>}
      {campaign && (
        <div className="package-ad-usage">
          <label>
            {searches(campaign.impressionsUsed)} of {searches(campaign.impressionLimit)} searches used
            <progress aria-label="Advertisement impressions used" value={campaign.impressionsUsed} max={campaign.impressionLimit} />
          </label>
          <p>{searches(campaign.remaining)} remaining · {campaign.coverageRadiusKm} km · {money(campaign.cost)}</p>
          <p>Total package charges · {money(details.totalCharges)}</p>
          {canToggle && <p>{campaign.active ? 'Click ADDbyPackage again to pause.' : 'Click ADDbyPackage to resume with your remaining searches.'}</p>}
        </div>
      )}
      <div id={optionsId} hidden={!open || canToggle || !details?.canRun}>
        {open && !canToggle && details?.canRun && (
          <form className="package-ad-options" onSubmit={purchase}>
            <fieldset>
              <legend>Choose an advertisement package</legend>
              <div className="package-ad-table">
                <table>
                  <thead><tr><th scope="col">Package</th><th scope="col">Cost</th><th scope="col">Searches</th><th scope="col">Radius</th></tr></thead>
                  <tbody>
                    {details.packages.map((item) => (
                      <tr key={item.name}>
                        <td><label><input type="radio" name={optionsId} checked={selection === item.name}
                          onChange={() => setSelection(item.name)} disabled={busy} /> {item.name}</label></td>
                        <td>{money(item.cost)}</td>
                        <td>{searches(item.impressionLimit)}</td>
                        <td>{item.coverageRadiusKm} km</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </fieldset>
            <p>The package cost is charged to your visitor account.</p>
            <Button type="submit" disabled={busy || !choice}>{busy ? 'Saving…' : choice ? `Buy for ${money(choice.cost)}` : 'Buy package'}</Button>
          </form>
        )}
      </div>
    </section>
  );
}
