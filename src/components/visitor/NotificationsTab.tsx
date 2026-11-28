import React, { useEffect, useMemo } from 'react';
import { ArrowLeft, BellRing, Clock, MapPin, X, Check, UserPlus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { ServiceRequestNotif, VisitorAlternate } from '../../data/mock';
import type { NotificationDto } from '../../lib/communityApi';

/** "2026-11-25T10:30:00" / Date / number -> milliseconds (0 when it cannot be read) */
const toTime = (value: unknown): number => {
  if (value instanceof Date) return value.getTime() || 0;
  if (typeof value === 'number') return value;
  return Date.parse(String(value ?? '')) || 0;
};

interface VisitorNotificationsProps {
  onBack: () => void;
  pendingRequests: ServiceRequestNotif[];
  alternateRequests: Array<VisitorAlternate & { createdAt?: string }>;
  onAcceptAlternate: (id: string) => void;
  onRejectAlternate: (id: string) => void;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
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

// one single list: every kind of notification is mixed together and the newest is always on top
type Entry =
  | { kind: 'db'; key: string; time: number; id: number; data: NotificationDto }
  | { kind: 'alt'; key: string; time: number; id: number; data: VisitorAlternate & { createdAt?: string } }
  | { kind: 'req'; key: string; time: number; id: number; data: ServiceRequestNotif };

const hashId = (s: string) => Number(String(s).replace(/\D/g, '')) || 0;

export const VisitorNotifications: React.FC<VisitorNotificationsProps> = ({
  onBack,
  pendingRequests,
  alternateRequests,
  onAcceptAlternate,
  onRejectAlternate,
  onAccept,
  onReject,
  databaseNotifications = [],
  onMarkDatabaseRead,
  onDismissDatabaseNotification,
}) => {
  const unreadDb = databaseNotifications.filter(n => !Boolean(n.isRead));
  const totalRequests = pendingRequests.length + alternateRequests.length + unreadDb.length;

  // No "Read" button: unread ones are marked read by themselves a few seconds after they are on screen.
  const unreadIds = unreadDb.map(n => n.notificationId).join(',');
  useEffect(() => {
    if (!unreadIds || !onMarkDatabaseRead) return;
    const timer = window.setTimeout(() => {
      unreadIds.split(',').forEach(id => onMarkDatabaseRead(Number(id)));
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [unreadIds, onMarkDatabaseRead]);

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = [
      ...databaseNotifications.map<Entry>(n => ({ kind: 'db', key: `db-${n.notificationId}`, time: toTime(n.createdAt), id: Number(n.notificationId), data: n })),
      ...alternateRequests.map<Entry>(a => ({ kind: 'alt', key: `alt-${a.id}`, time: toTime(a.createdAt), id: hashId(a.id), data: a })),
      ...pendingRequests.map<Entry>(r => ({ kind: 'req', key: `req-${r.id}`, time: toTime(r.timestamp), id: hashId(r.id), data: r })),
    ];
    // newest first (time), then highest id first
    return list.sort((a, b) => b.time - a.time || b.id - a.id);
  }, [databaseNotifications, alternateRequests, pendingRequests]);

  return (
    <div className="h-full flex flex-col bg-slate-50">
      <div className="p-4 bg-white border-b border-slate-100 flex items-center gap-3 sticky top-0 z-10 shadow-sm">
        <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </button>
        <h1 className="text-lg font-bold text-slate-900">Notifications</h1>
        {totalRequests > 0 && (
          <span className="ml-auto bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">
            {totalRequests} new
          </span>
        )}
      </div>

      <div className="p-4 space-y-3 overflow-y-auto flex-1 pb-24">
        <AnimatePresence initial={false}>
          {entries.map(entry => {
            if (entry.kind === 'db') {
              const n = entry.data;
              const unread = !Boolean(n.isRead);
              return (
                <motion.article
                  key={entry.key}
                  layout
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 40 }}
                  transition={{ duration: 0.2 }}
                  className={`rounded-2xl border bg-white p-4 shadow-sm ${unread ? 'border-teal-200' : 'border-slate-100'}`}
                >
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

            if (entry.kind === 'alt') {
              const request = entry.data;
              return (
                <motion.div
                  key={entry.key}
                  layout
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 40 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-2xl border-l-4 border-l-teal-500 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-teal-100">
                      <UserPlus className="h-5 w-5 text-teal-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900">New Coverage Request</p>
                        <span className="text-[10px] text-slate-400">{entry.time ? timeAgo(new Date(entry.time)) : 'Just now'}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-teal-800">{request.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{request.profession} · {request.relationship}</p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        Wants to add you as an alternate provider for out-of-station service coverage.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onRejectAlternate(request.id)}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white py-2.5 text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      <X className="h-4 w-4" /> Reject
                    </button>
                    <button
                      onClick={() => onAcceptAlternate(request.id)}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2.5 text-xs font-bold text-white hover:bg-teal-700"
                    >
                      <Check className="h-4 w-4" /> Accept
                    </button>
                  </div>
                </motion.div>
              );
            }

            const req = entry.data;
            return (
              <motion.div
                key={entry.key}
                layout
                initial={{ opacity: 0, y: -16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 40 }}
                transition={{ duration: 0.2 }}
              >
                <div className="bg-white rounded-2xl border-l-4 border-l-blue-500 shadow-sm overflow-hidden">
                  <div className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-blue-100 rounded-lg text-blue-600">
                          <BellRing className="w-4 h-4" />
                        </div>
                        <span className="font-semibold text-sm text-blue-900">New Service Request</span>
                      </div>
                      <span className="text-[10px] text-slate-400">{timeAgo(req.timestamp)}</span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-base mb-0.5">{req.serviceLabel}</h3>
                    <p className="text-slate-500 text-sm mb-3">From: {req.residentName} · {req.residentAddress}</p>

                    <div className="space-y-1.5 mb-4">
                      {req.scheduleGroups.slice(0, 2).map((g, gi) => (
                        <div key={gi} className="flex items-center gap-3 text-xs text-slate-600">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span className="font-medium">{g.days.join(', ')}</span>
                          </div>
                          <span>{g.from} – {g.to}</span>
                          {g.details && <span className="text-slate-400 truncate">· {g.details}</span>}
                        </div>
                      ))}
                      {req.scheduleGroups.length > 2 && (
                        <p className="text-xs text-slate-400">+ {req.scheduleGroups.length - 2} more groups</p>
                      )}
                    </div>

                    <div className="p-2.5 bg-blue-50 rounded-xl border border-blue-100 mb-4 flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <p className="text-xs text-blue-700">
                        Starts {new Date(req.startDate).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => onReject(req.id)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-red-200 text-red-600 bg-white text-sm font-semibold hover:bg-red-50 transition-colors"
                      >
                        <X className="w-4 h-4" />
                        Reject
                      </button>
                      <button
                        onClick={() => onAccept(req.id)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
                      >
                        <Check className="w-4 h-4" />
                        Accept
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {entries.length === 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-3">
              <BellRing className="w-8 h-8 text-slate-400" />
            </div>
            <p className="font-semibold text-slate-700 mb-1">No notifications</p>
            <p className="text-sm text-slate-400">New service and alternate requests will appear here.</p>
          </motion.div>
        )}
      </div>
    </div>
  );
};