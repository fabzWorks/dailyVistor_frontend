'use client';

import { useState } from 'react';
import { CheckCircle2, Pencil, Send, StickyNote } from 'lucide-react';
import { toast } from 'sonner';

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
      if (note) toast.success(`Instruction sent to ${visitor}`);
      else toast.info('Instruction removed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update the instruction');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
        <StickyNote className="h-3.5 w-3.5 shrink-0" /> Instruction for {visitor}
      </p>
      {editing ? (
        <form
          className="mt-2 space-y-2"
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
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
          <div className="flex items-center justify-end gap-3">
            <span className="text-xs text-slate-500">{text.length}/{NOTE_MAX}</span>
            {saved && (
              <button type="button" onClick={() => setDraft(null)} disabled={locked} className="text-xs font-semibold text-slate-600 hover:underline">
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={locked || !text.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" /> Send
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="whitespace-pre-wrap break-words text-sm text-amber-900">{saved}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-xs text-amber-700">
              <CheckCircle2 className="h-3 w-3" /> Sent
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDraft(saved)}
                disabled={locked}
                className="flex items-center gap-1 text-xs font-bold text-amber-800 hover:underline disabled:opacity-60"
              >
                <Pencil className="h-3 w-3" /> Edit
              </button>
              <button
                type="button"
                onClick={() => void save('')}
                disabled={locked}
                className="text-xs font-bold text-red-600 hover:underline disabled:opacity-60"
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
