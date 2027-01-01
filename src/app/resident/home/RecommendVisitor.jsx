'use client';

import { useEffect, useState } from 'react';
import { Send, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import './RecommendVisitor.css';

export function RecommendVisitor({ residentId, neighbours = [], onClose }) {
  const [providers, setProviders] = useState([]);
  const [recipientId, setRecipientId] = useState('');
  const [providerId, setProviderId] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const linkedNeighbours = neighbours.filter((neighbour) => Number(neighbour.linkedUserId) > 0);

  useEffect(() => {
    let cancelled = false;
    axios.get(`/recommendations/providers/${residentId}`)
      .then((rows) => { if (!cancelled) setProviders(rows ?? []); })
      .catch((error) => { if (!cancelled) toast.error(error.message || 'Highly rated visitors load nahi huay.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [residentId]);

  async function submit(event) {
    event.preventDefault();
    if (!recipientId || !providerId || sending) return;
    setSending(true);
    try {
      await axios.post('/recommendations', {
        senderUserId: Number(residentId),
        recipientAlternateId: Number(recipientId),
        providerId: Number(providerId),
        message: message.trim() || null,
      });
      toast.success('Visitor ki recommendation neighbour ko bhej di.');
      if (onClose) {
        onClose();
      } else {
        setRecipientId('');
        setProviderId('');
        setMessage('');
      }
    } catch (error) {
      toast.error(error.message || 'Recommendation send nahi hui.');
    } finally {
      setSending(false);
    }
  }

  const content = (
      <section className={onClose ? 'recommend-visitor-dialog' : 'recommend-visitor-inline'}
        role={onClose ? 'dialog' : undefined} aria-modal={onClose ? true : undefined} aria-labelledby="recommend-visitor-title">
        <header className="recommend-visitor-header">
          <div>
            <h2 id="recommend-visitor-title">Recommend a visitor</h2>
            <p>Apne neighbour ko achi rating wala service visitor suggest karein.</p>
          </div>
          {onClose && <button type="button" onClick={onClose} disabled={sending} aria-label="Close recommendation"><X size={20} /></button>}
        </header>
        <form onSubmit={submit}>
          <label className="recommend-visitor-field">
            Neighbour / friend
            <select value={recipientId} onChange={(event) => setRecipientId(event.target.value)} required>
              <option value="">Select a linked neighbour</option>
              {linkedNeighbours.map((neighbour) => <option key={neighbour.id} value={neighbour.id}>{neighbour.name}</option>)}
            </select>
          </label>
          {!linkedNeighbours.length && <p className="recommend-visitor-hint">Pehle neighbour ko linked account ke saath add karein, taake usay notification mil sake.</p>}

          <fieldset className="recommend-visitor-providers">
            <legend>Highly rated visitors</legend>
            {loading ? <p className="recommend-visitor-hint">Visitors load ho rahe hain…</p> : providers.length ? providers.map((provider) => (
              <label className={`recommend-visitor-provider ${String(providerId) === String(provider.providerId) ? 'recommend-visitor-provider-selected' : ''}`} key={provider.providerId}>
                <input type="radio" name="recommend-provider" value={provider.providerId} checked={String(providerId) === String(provider.providerId)} onChange={() => setProviderId(String(provider.providerId))} />
                <span className="recommend-visitor-provider-info">
                  <strong>{provider.providerName}</strong>
                  <span>{provider.serviceName}</span>
                </span>
                <span className="recommend-visitor-score"><Star size={15} fill="currentColor" /> {Number(provider.rating).toFixed(1)}</span>
              </label>
            )) : <p className="recommend-visitor-hint">4 ya zyada rating wala visitor abhi available nahi.</p>}
          </fieldset>

          <label className="recommend-visitor-field">
            Message (optional)
            <textarea rows={3} maxLength={255} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Maine inki service use ki hai, aap bhi try kar sakte hain." />
          </label>
          <button type="submit" className="recommend-visitor-submit" disabled={sending || loading || !providers.length || !linkedNeighbours.length || !providerId || !recipientId}>
            <Send size={17} /> {sending ? 'Sending…' : 'Send recommendation'}
          </button>
        </form>
      </section>
  );

  return onClose ? (
    <div className="recommend-visitor-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !sending && onClose()}>
      {content}
    </div>
  ) : content;
}
