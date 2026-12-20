'use client';

import { useState } from 'react';
import { CheckCircle2, Pencil, Send, StickyNote } from 'lucide-react';
import { toast } from 'sonner';
import './DeliveryInstruction.css';

const NOTE_MAX = 240;

export function DeliveryInstruction({ delivery, onSaveNote, disabled = false }) {
  const saved = delivery.residentNote ?? '';
  const visitor = delivery.providerName || 'Your visitor';
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const editing = draft !== null || !saved;
  const text = draft ?? '';
  const locked = disabled || busy;

  const save = async (note) => {
    setBusy(true);
    try {
      await onSaveNote(delivery.subscriptionId, note, String(delivery.attendanceDate ?? '').slice(0, 10) || undefined);
      setDraft(null);
      if (note) toast.success(saved ? 'Instruction updated' : `Instruction sent to ${visitor}`);
      else toast.info('Instruction removed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update the instruction');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="delivery-instruction-instruction-for-text">
        <StickyNote className="delivery-instruction-size-stickynote" /> Instruction for {visitor}
      </p>
      {editing ? (
        <form
          className="delivery-instruction-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!locked && text.trim()) void save(text.trim());
          }}
        >
          <textarea
            aria-label={`Instruction for ${visitor}`}
            value={text}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={NOTE_MAX}
            disabled={locked}
            rows={3}
            placeholder="e.g. Please leave the milk at the gate."
            className="delivery-instruction-textarea"
          />
          <div className="delivery-instruction-row">
            <span className="delivery-instruction-label">{text.length}/{NOTE_MAX}</span>
            {saved && (
              <button type="button" onClick={() => setDraft(null)} disabled={locked} className="delivery-instruction-button">
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={locked || !text.trim()}
              className="delivery-instruction-submit-button"
            >
              <Send className="delivery-instruction-size-send" /> {saved ? 'Save changes' : 'Send'}
            </button>
          </div>
        </form>
      ) : (
        <div className="delivery-instruction-panel">
          <p className="delivery-instruction-text">{saved}</p>
          <div className="delivery-instruction-row-2">
            <span className="delivery-instruction-sent-label">
              <CheckCircle2 className="delivery-instruction-size-checkcircle2" /> Sent
            </span>
            <div className="delivery-instruction-row-3">
              <button
                type="button"
                onClick={() => setDraft(saved)}
                disabled={locked}
                className="delivery-instruction-button-2"
              >
                <Pencil className="delivery-instruction-size-checkcircle2" /> Edit
              </button>
              <button
                type="button"
                onClick={() => void save('')}
                disabled={locked}
                className="delivery-instruction-button-3"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
