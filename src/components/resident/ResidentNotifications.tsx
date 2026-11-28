'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Initials } from '../ui/common';
import { ArrowLeft, CheckCircle2, XCircle, Clock, Bell, AlertCircle, Star, User, UserPlus, Check, X, Navigation, StickyNote, Send, Pencil, Eye } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { Neighbour, ServiceRequestNotif } from '../../data/mock';
import { toast } from 'sonner';
import type { NotificationDto, DeliveryDto } from '../../lib/communityApi';
import { time12 } from '../../lib/deliveryTime';

/** "2026-11-25T10:30:00" / Date / number -> milliseconds (0 when it cannot be read) */
const toTime = (value: unknown): number => {
  if (value instanceof Date) return value.getTime() || 0;
  if (typeof value === 'number') return value;
  return Date.parse(String(value ?? '')) || 0;
};

const FIRST_SEEN_KEY = 'sv_notif_first_seen_v1';

/**
 * Some cards (visitor arriving, request answered) have no created-at time in the database.
 * This remembers the moment this browser FIRST saw each card, so a brand-new card gets "now"
 * and lands at the very top of the list, and keeps its place after a refresh.
 */
function useFirstSeen(keys: string[]): Record<string, number> {
  const store = useRef<Record<string, number> | null>(null);
  if (store.current === null) {
    try { store.current = typeof window === 'undefined' ? {} : JSON.parse(window.localStorage.getItem(FIRST_SEEN_KEY) || '{}'); }
    catch { store.current = {}; }
  }

  const signature = keys.join('|');
  const times = useMemo(() => {
    const out: Record<string, number> = {};
    const now = Date.now();
    keys.forEach((key, i) => {
      if (store.current![key] === undefined) store.current![key] = now + i;
      out[key] = store.current![key];
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  useEffect(() => {
    try {
      const entries = Object.entries(store.current!).sort((a, b) => b[1] - a[1]).slice(0, 300);
      window.localStorage.setItem(FIRST_SEEN_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch { /* ignore */ }
  }, [signature]);

  return times;
}

interface ResidentNotificationsProps {
  notifications: ServiceRequestNotif[];
  alternateRequests: Array<Neighbour & { createdAt?: string }>;
  /** today's deliveries whose visitor is on the way / has arrived (from the database) */
  arrivals: DeliveryDto[];
  onSaveNote: (subscriptionId: number, text: string) => Promise<void>;
  /** resident taps OK -> the delivery is completed in the database */
  onConfirmDelivery: (subscriptionId: number) => Promise<void>;
  onAcceptAlternate: (id: string) => void;
  onRejectAlternate: (id: string) => void;
  onBack: () => void;
  databaseNotifications?: NotificationDto[];
  /** used only to clear the "new" badge automatically - there is no Read button any more */
  onMarkDatabaseRead?: (id: number) => void;
  onDismissDatabaseNotification?: (id: number) => void;
}

function timeAgo(d: Date): string {
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const NOTE_MAX = 240;

/**
 * "Your visitor is almost here / has arrived". The resident leaves an instruction for the visitor
 * (the visitor can only read it) and, once the visitor has arrived, confirms with OK.
 */
const ArrivalAlertCard: React.FC<{
  delivery: DeliveryDto;
  onSaveNote: (subscriptionId: number, text: string) => Promise<void>;
  onConfirm: (subscriptionId: number) => Promise<void>;
  index: number;
}> = ({ delivery, onSaveNote, onConfirm, index }) => {
  const saved = delivery.residentNote ?? '';
  const [draft, setDraft] = useState(saved);
  const [editing, setEditing] = useState(!saved);
  const [busy, setBusy] = useState(false);
  const visitor = delivery.providerName || 'Your visitor';
  const arrived = String(delivery.visitStatus).toUpperCase() === 'ARRIVED';

  const save = async () => {
    const text = draft.trim();
    if (!text) { toast.error('Write an instruction first'); return; }
    setBusy(true);
    try { await onSaveNote(delivery.subscriptionId, text); setEditing(false); toast.success(`Instruction sent to ${visitor}`); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Instruction save nahi hui'); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true);
    try { await onSaveNote(delivery.subscriptionId, ''); setDraft(''); setEditing(true); toast.info('Instruction removed'); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Remove nahi hui'); }
    finally { setBusy(false); }
  };

  const confirm = async () => {
    setBusy(true);
    try { await onConfirm(delivery.subscriptionId); toast.success('Delivery completed'); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Confirm nahi hui'); }
    finally { setBusy(false); }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`rounded-2xl border-l-4 bg-white p-4 shadow-sm ${arrived ? 'border-l-green-500' : 'border-l-orange-500'}`}
    >
      <div className="flex items-start gap-3">
        <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${arrived ? 'bg-green-100' : 'bg-orange-100'}`}>
          <Navigation className={`h-5 w-5 ${arrived ? 'text-green-600' : 'text-orange-600'}`} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900">
            {arrived ? `${visitor} has arrived` : `${visitor} is on the way`}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{delivery.serviceName} · {time12(delivery.visitTime)} – {time12(delivery.visitEndTime)}</p>
        </div>
      </div>

      {arrived && (
        <button
          onClick={confirm}
          disabled={busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 py-3 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-60"
        >
          <CheckCircle2 className="h-4 w-4" /> OK - delivery received
        </button>
      )}

      <div className="mt-4 border-t border-slate-100 pt-4">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
          <StickyNote className="h-3.5 w-3.5" /> Instruction for {visitor}
        </p>

        {editing ? (
          <div className="mt-2 space-y-2">
            <textarea
              value={draft}
              onChange={e => setDraft(e.target.value.slice(0, NOTE_MAX))}
              rows={3}
              placeholder="e.g. Please leave it at the gate, the bell is not working."
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1 text-[11px] text-slate-400">
                <Eye className="h-3 w-3" /> {visitor} can only read this.
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-400">{draft.length}/{NOTE_MAX}</span>
                <button
                  onClick={save}
                  disabled={busy}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" /> Send
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <p className="whitespace-pre-wrap text-sm text-amber-900">{saved}</p>
            <div className="mt-2 flex items-center justify-between">
              <span className="flex items-center gap-1 text-[11px] text-amber-700">
                <CheckCircle2 className="h-3 w-3" /> Sent - {visitor} can read it
              </span>
              <div className="flex items-center gap-3">
                <button onClick={() => setEditing(true)} className="flex items-center gap-1 text-[11px] font-bold text-amber-800 hover:underline">
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button onClick={remove} disabled={busy} className="text-[11px] font-bold text-red-600 hover:underline">
                  Remove
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

type Entry =
  | { kind: 'db'; key: string; time: number; id: number; data: NotificationDto }
  | { kind: 'arrival'; key: string; time: number; id: number; data: DeliveryDto }
  | { kind: 'alt'; key: string; time: number; id: number; data: Neighbour & { createdAt?: string } }
  | { kind: 'resp'; key: string; time: number; id: number; data: ServiceRequestNotif };

const numericId = (s: string) => Number(String(s).replace(/\D/g, '')) || 0;
const todayKey = () => new Date().toISOString().slice(0, 10);

export const ResidentNotifications: React.FC<ResidentNotificationsProps> = ({
  notifications,
  alternateRequests,
  arrivals,
  onSaveNote,
  onConfirmDelivery,
  onAcceptAlternate,
  onRejectAlternate,
  onBack, databaseNotifications = [], onMarkDatabaseRead, onDismissDatabaseNotification,
}) => {
  const unreadDb = databaseNotifications.filter(n => !Boolean(n.isRead));
  const totalNotifications = notifications.length + alternateRequests.length + arrivals.length + unreadDb.length;

  // No "Read" button: unread ones are marked read by themselves a few seconds after they are on screen.
  const unreadIds = unreadDb.map(n => n.notificationId).join(',');
  useEffect(() => {
    if (!unreadIds || !onMarkDatabaseRead) return;
    const timer = window.setTimeout(() => {
      unreadIds.split(',').forEach(id => onMarkDatabaseRead(Number(id)));
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [unreadIds, onMarkDatabaseRead]);

  // cards that have no created-at time in the database: remember when each one first appeared
  const arrivalKeys = arrivals.map(d => `arrival-${d.subscriptionId}-${String(d.visitStatus).toUpperCase()}-${todayKey()}`);
  const responseKeys = notifications.map(n => `resp-${n.id}-${n.status}`);
  const firstSeen = useFirstSeen([...arrivalKeys, ...responseKeys]);

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = [
      ...databaseNotifications.map<Entry>(n => ({ kind: 'db', key: `db-${n.notificationId}`, time: toTime(n.createdAt), id: Number(n.notificationId), data: n })),
      ...arrivals.map<Entry>((d, i) => ({ kind: 'arrival', key: `arrival-${d.subscriptionId}`, time: firstSeen[arrivalKeys[i]] ?? Date.now(), id: Number(d.subscriptionId), data: d })),
      ...alternateRequests.map<Entry>(a => ({ kind: 'alt', key: `alt-${a.id}`, time: toTime(a.createdAt), id: numericId(a.id), data: a })),
      ...notifications.map<Entry>((n, i) => ({ kind: 'resp', key: `resp-${n.id}`, time: firstSeen[responseKeys[i]] ?? toTime(n.timestamp), id: numericId(n.id), data: n })),
    ];
    // newest first (time), then highest id first - a new notification always lands on the very top
    return list.sort((a, b) => b.time - a.time || b.id - a.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [databaseNotifications, arrivals, alternateRequests, notifications, firstSeen]);

  return (
    <div className="h-full flex flex-col bg-slate-50">
      <div className="p-4 bg-white border-b border-slate-100 flex items-center gap-3 sticky top-0 z-10 shadow-sm">
        <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </button>
        <h1 className="text-lg font-bold text-slate-900">Notifications</h1>
        {totalNotifications > 0 && (
          <span className="ml-auto bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">
            {totalNotifications} new
          </span>
        )}
      </div>

      <div className="mx-auto w-full max-w-3xl flex-1 space-y-3 overflow-y-auto p-6 pb-24">
        <AnimatePresence initial={false}>
          {entries.map((entry, index) => {
            const motionProps = {
              layout: true as const,
              initial: { opacity: 0, y: -16 },
              animate: { opacity: 1, y: 0 },
              exit: { opacity: 0, x: 40 },
              transition: { duration: 0.2 },
            };

            if (entry.kind === 'db') {
              const n = entry.data;
              const unread = !Boolean(n.isRead);
              return (
                <motion.article key={entry.key} {...motionProps} className={`rounded-2xl border bg-white p-4 shadow-sm ${unread ? 'border-blue-200' : 'border-slate-100'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{n.title}</p>
                      <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                      <p className="mt-2 text-[10px] text-slate-400">{new Date(n.createdAt).toLocaleString()}</p>
                    </div>
                    <button onClick={() => onDismissDatabaseNotification?.(n.notificationId)} className="shrink-0 text-xs font-semibold text-slate-400 hover:text-slate-600">
                      Dismiss
                    </button>
                  </div>
                </motion.article>
              );
            }

            if (entry.kind === 'arrival') {
              return (
                <motion.div key={entry.key} layout initial={motionProps.initial} animate={motionProps.animate} exit={motionProps.exit} transition={motionProps.transition}>
                  <ArrivalAlertCard
                    delivery={entry.data}
                    onSaveNote={onSaveNote}
                    onConfirm={onConfirmDelivery}
                    index={index}
                  />
                </motion.div>
              );
            }

            if (entry.kind === 'alt') {
              const request = entry.data;
              return (
                <motion.div key={entry.key} {...motionProps} className="rounded-2xl border-l-4 border-l-blue-500 bg-white p-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-blue-100">
                      <UserPlus className="h-5 w-5 text-blue-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900">New Alternate Request</p>
                        <span className="text-[10px] text-slate-400">{entry.time ? timeAgo(new Date(entry.time)) : 'Just now'}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-blue-800">{request.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{request.location}</p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        Wants to add you as a trusted alternate for out-of-station deliveries.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        onRejectAlternate(request.id);
                        toast.error(`Request from ${request.name} declined`);
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white py-2.5 text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      <X className="h-4 w-4" /> Reject
                    </button>
                    <button
                      onClick={() => {
                        onAcceptAlternate(request.id);
                        toast.success(`${request.name} added to your alternates`);
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      <Check className="h-4 w-4" /> Accept
                    </button>
                  </div>
                </motion.div>
              );
            }

            const notif = entry.data;
            return (
              <motion.div key={entry.key} {...motionProps}>
                <div className={`bg-white rounded-2xl border-l-4 shadow-sm p-4 ${notif.status === 'accepted' ? 'border-l-green-500' : 'border-l-red-400'}`}>
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-lg ${notif.status === 'accepted' ? 'bg-green-100' : 'bg-red-100'}`}>
                        {notif.status === 'accepted'
                          ? <CheckCircle2 className="w-4 h-4 text-green-600" />
                          : <XCircle className="w-4 h-4 text-red-500" />}
                      </div>
                      <span className={`font-semibold text-sm ${notif.status === 'accepted' ? 'text-green-800' : 'text-red-700'}`}>
                        {notif.status === 'accepted' ? 'Request Accepted' : 'Request Declined'}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">{timeAgo(new Date(entry.time))}</span>
                  </div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <Initials name={notif.providerName} className="w-9 h-9 rounded-full border-2 border-white shadow-sm text-xs" />
                    <div>
                      <p className="text-sm font-bold text-slate-900">{notif.providerName}</p>
                      <p className="text-xs text-slate-500">{notif.serviceLabel}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2">
                    {notif.status === 'accepted'
                      ? `Your ${notif.serviceLabel} subscription has been activated. Service starts ${new Date(notif.startDate).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })}.`
                      : `${notif.providerName} could not accept your ${notif.serviceLabel} request. Please try another provider.`}
                  </p>
                  {notif.status === 'accepted' && notif.scheduleGroups.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {notif.scheduleGroups.map((g, gi) => (
                        <div key={gi} className="flex items-center gap-2 text-xs text-slate-500">
                          <Clock className="w-3 h-3 shrink-0 text-slate-400" />
                          <span className="font-medium text-slate-700">{g.days.join(', ')}</span>
                          <span>{g.from} – {g.to}</span>
                          {g.details && <span className="text-slate-400">· {g.details}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {entries.length === 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-3">
              <Bell className="w-8 h-8 text-slate-400" />
            </div>
            <p className="font-semibold text-slate-700 mb-1">No notifications</p>
            <p className="text-sm text-slate-400">Updates about your deliveries and requests will appear here.</p>
          </motion.div>
        )}
      </div>
    </div>
  );
};