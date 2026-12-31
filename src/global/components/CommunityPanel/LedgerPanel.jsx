'use client';
import { useEffect, useState } from 'react';
import axios from '../../../lib/axios';
import { readSession } from '../../../lib/session';

const defaultBox = { display: 'grid', gap: 8, padding: 14, margin: '12px 0', border: '1px solid #8884', borderRadius: 12 };

export function LedgerPanel({ userId = readSession()?.sessionUser?.userId, box = defaultBox, compact = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = () => axios.get(`/ledger/${userId}`).then(setData).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [userId]);
  const act = async (r) => {
    try {
      if (r.kind === 'ORDER') await axios.post(`/servicerequest/${r.id}/${r.pays ? 'pay' : 'confirm-payment'}`);
      else await axios.post(`/payments/${r.pays ? 'resident-pay' : 'provider-confirm'}`, { subscriptionId: r.id, action: 'CONFIRM' });
      setError('');
      load();
    } catch (e) { setError(e.message); }
  };
  if (!data) return <div style={box}>{error || 'Loading payments...'}</div>;

  const sections = [['Payable (aap ne dene hain)', true], ['Receivable (aap ne lene hain)', false]];
  return (
    <div style={box}>
      {sections.map(([title, pays]) => {
        const rows = data.dues.filter((r) => Boolean(r.pays) === pays);
        if (!rows.length) return null;
        return (
          <div key={title}>
            <b>{title}: Rs. {rows.reduce((sum, r) => sum + r.amount, 0).toFixed(2)}</b>
            {rows.map((r) => (
              <p key={r.kind + r.id}>
                {r.person} - {r.note}: Rs. {r.amount.toFixed(2)}{' '}
                {pays === (r.state !== 'PAID_PENDING_CONFIRMATION')
                  ? <button onClick={() => act(r)}>{pays ? 'Cash paid' : 'Confirm received'}</button>
                  : r.state === 'PAID_PENDING_CONFIRMATION' && <i>Waiting for confirmation</i>}
              </p>
            ))}
          </div>
        );
      })}
      {!data.dues.length && <b>No pending payments</b>}
      {error && <p role="alert">{error}</p>}
      {!compact && <b>Payment history</b>}
      {!compact && data.history.map((r) => (
        <p key={r.note + r.id}>{r.note} - {r.pays ? 'Paid to' : 'Received from'} {r.person}: Rs. {r.amount.toFixed(2)}</p>
      ))}
    </div>
  );
}
