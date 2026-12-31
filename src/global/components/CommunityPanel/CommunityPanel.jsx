'use client';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import axios from '../../../lib/axios';
import { LedgerPanel } from './LedgerPanel';

const box = { display: 'grid', gap: 8, padding: 14, margin: '12px 0', border: '1px solid #8884', borderRadius: 12 };
const field = { padding: 8, border: '1px solid #8886', borderRadius: 8, background: 'transparent', color: 'inherit', width: '100%' };
const img = { maxWidth: '100%', borderRadius: 8 };

export function CommunityPanel({ userId, provider = false }) {
  const [data, setData] = useState({ subscriptions: [], complaints: [], proofs: [] });
  const [f, setF] = useState({});
  const load = useCallback(() => axios.get(`/community/${userId}`).then(setData).catch((e) => toast.error(e.message)), [userId]);
  useEffect(() => { load(); }, [load]);

  const send = async (path, body = {}, method = 'post') => {
    try {
      await axios[method](`/community/${path}`, { ...f, ...body, userId, subscriptionId: Number(f.subscriptionId) || 0 });
      toast.success('Saved');
      load();
    } catch (e) { toast.error(e.message); }
  };
  const input = (key, placeholder, type = 'text') => (
    <input style={field} type={type} placeholder={placeholder} aria-label={placeholder} onChange={(e) => setF((v) => ({ ...v, [key]: e.target.value }))} />
  );
  const pickPhoto = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2_000_000) { e.target.value = ''; return toast.error('Photo must be under 2 MB'); }
    const reader = new FileReader();
    reader.onload = () => setF((v) => ({ ...v, photo: reader.result }));
    reader.readAsDataURL(file);
  };
  const subscriptionFields = (
    <>
      <select style={field} aria-label="Subscription" onChange={(e) => setF((v) => ({ ...v, subscriptionId: e.target.value }))}>
        <option value="">Select subscription</option>
        {data.subscriptions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      <input type="file" accept="image/*" aria-label="Photo" onChange={pickPhoto} />
    </>
  );

  return (
    <div>
      <LedgerPanel userId={userId} box={box} />
      {provider ? (
        <>
          <div style={box}>
            <b>Announce holiday</b>
            {input('start', 'Start date', 'date')}{input('end', 'End date', 'date')}{input('text', 'Reason')}
            <button style={field} onClick={() => send('holiday')}>Notify residents</button>
          </div>
          <div style={box}>
            <b>Delivery photo</b>{subscriptionFields}
            <button style={field} onClick={() => send('proof')}>Upload proof</button>
          </div>
          <div style={box}>
            <b>Emergency contacts</b>
            {data.subscriptions.filter((s) => s.contact).map((s) => <p key={s.id}>{s.label}: {s.contact}</p>)}
          </div>
        </>
      ) : (
        <>
          <div style={box}>
            <b>Emergency contact</b>
            {input('name', 'Contact name')}{input('phone', 'Phone number', 'tel')}
            <button style={field} onClick={() => send('contact')}>Save contact</button>
          </div>
          <div style={box}>
            <b>Register complaint</b>{subscriptionFields}{input('text', 'What went wrong?')}
            <button style={field} onClick={() => send('complaint')}>Submit complaint</button>
          </div>
        </>
      )}
      <div style={box}>
        <b>Complaints</b>
        {data.complaints.map((c) => (
          <div key={c.id}>
            <p>{c.title} ({c.status}): {c.text}</p>
            {c.photo && <img style={img} src={c.photo} alt="Complaint evidence" />}
            {provider && c.status !== 'RESOLVED' && ['IN_PROGRESS', 'RESOLVED'].map((status) => (
              <button key={status} style={field} onClick={() => send(`complaint/${c.id}`, { status }, 'put')}>Mark {status}</button>
            ))}
          </div>
        ))}
      </div>
      <div style={box}>
        <b>Delivery proofs</b>
        {data.proofs.map((p) => <div key={p.id}><p>{p.title}</p><img style={img} src={p.photo} alt="Delivery proof" /></div>)}
      </div>
    </div>
  );
}
