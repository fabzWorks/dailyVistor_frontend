'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Card, Badge, Button, Initials } from '@/components/ui/common';
import { DeliveryInstruction } from '@/components/resident/DeliveryInstruction';
import {
  Bell,
  Sparkles,
  ChevronRight,
  CheckCircle2,
  MessageSquare,
  Calendar as CalendarIcon,
  XCircle,
  Phone,
  AlertTriangle,
  ArrowRight,
  Clock,
  Package,
  Navigation,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '@/context/AppState';
import { useFullProfile, formatAddress } from '@/hooks/useFullProfile';
import { expandDays } from '@/utils/communityMappers';
import { compareResidentDeliveryProgress, deliveryPhase } from '@/utils/deliveryTime';
import { getResidentDeliveries } from '@/services/communityService';
import { toast } from 'sonner';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerFooter } from '@/components/ui/drawer';

function formatOosDates(dates) {
  if (dates.length === 0) return '';
  const sorted = [...dates].sort();
  const formatted = sorted.map((d) => {
    const dt = new Date(d + 'T00:00:00');
    return dt.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' });
  });
  if (formatted.length <= 4) return formatted.join(', ');
  return `${formatted.slice(0, 3).join(', ')} + ${formatted.length - 3} more`;
}

export const ResidentHome = ({
  onRequestService,
  onLogout,
  onViewSubscription,
  outOfStation,
  onOutOfStationChange,
  onCancelOutOfStation,
  onOpenNotifications,
  notifCount = 0,
  onGoToSchedule,
  subscriptions = [],
  deliveries = [],
  onDeliveryAction,
  onSaveNote,
}) => {
  // Real name + real saved address (no more hard-coded "Block A, Flat 402")
  const { sessionUser } = useAppState();
  const { profile: me } = useFullProfile(sessionUser?.userId);
  const displayName = (me?.name ?? sessionUser?.name ?? '').trim();
  const displayAddress = formatAddress(me);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning ☀️' : hour < 17 ? 'Good Afternoon 🌤️' : 'Good Evening 🌙';
  const [selectedSubscription, setSelectedSubscription] = useState(null);

  const mySubscriptions = useMemo(() => subscriptions.filter((s) => s.status === 'Active'), [subscriptions]);
  // COMPLETED is final now (the resident's OK completes the delivery), so there is no second confirmation step
  const pendingCompletions = [];

  // ---------- current week: Monday to Sunday, with real dates ----------
  const dayChips = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const jsDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monday = new Date(todayStart);
  monday.setDate(todayStart.getDate() - ((todayStart.getDay() + 6) % 7));
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
  const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const [selectedIndex, setSelectedIndex] = useState((todayStart.getDay() + 6) % 7);
  const selectedDate = weekDays[selectedIndex];
  const selectedDay = jsDays[selectedDate.getDay()];
  const isToday = selectedDate.getTime() === todayStart.getTime();
  const isPast = selectedDate.getTime() < todayStart.getTime();
  const selectedDateText = selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  // records of the days that already passed this week (to know what was completed)
  const [pastRecords, setPastRecords] = useState({});
  useEffect(() => {
    const uid = sessionUser?.userId;
    if (!uid) return;
    let cancelled = false;
    weekDays
      .filter((d) => d.getTime() < todayStart.getTime())
      .forEach((d) => {
        const key = dateKey(d);
        getResidentDeliveries(uid, key)
          .then((rows) => {
            if (!cancelled) setPastRecords((prev) => ({ ...prev, [key]: rows }));
          })
          .catch(() => {});
      });
    return () => {
      cancelled = true;
    };
  }, [sessionUser?.userId, dateKey(monday), deliveries.length]);

  const daysOf = (sub) => (sub.groups?.length ? sub.groups.flatMap((g) => g.days) : expandDays(sub.schedule));
  const parseHM = (text) => {
    const m = text.match(/(\d+):(\d+)\s*(AM|PM)?/i);
    let h = m ? Number(m[1]) : 0;
    const min = m ? Number(m[2]) : 0;
    const p = m?.[3]?.toUpperCase();
    if (p === 'PM' && h !== 12) h += 12;
    if (p === 'AM' && h === 12) h = 0;
    return { h, min };
  };
  const to12 = (t) => {
    const m = t.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return t;
    const h = Number(m[1]);
    return `${h % 12 || 12}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
  };
  const groupOf = (sub) => sub.groups?.find((x) => x.days.includes(selectedDay));
  const startOf = (sub) => {
    const { h, min } = parseHM(groupOf(sub)?.from ?? sub.visitTime);
    const start = new Date(selectedDate);
    start.setHours(h, min, 0, 0);
    return start;
  };
  const timeText = (sub) => {
    const g = groupOf(sub);
    return g ? `${to12(g.from)} - ${to12(g.to)}` : `${sub.visitTime} - ${sub.visitEndTime}`;
  };
  const productText = (sub) => {
    const items = groupOf(sub)
      ?.items?.map((i) => `${i.productName} - ${i.quantity}`)
      .join(', ');
    return items || sub.productDetails || '';
  };

  // status of one service on the selected date

  const records = isToday ? deliveries : isPast ? pastRecords[dateKey(selectedDate)] : [];
  const recordsBySubscription = new Map(records?.map((record) => [String(record.subscriptionId), record]));
  const statusOf = (sub, delivery) => {
    if (!records) return 'LOADING';
    const group = groupOf(sub);
    return deliveryPhase(delivery ?? {
      attendanceDate: dateKey(selectedDate),
      visitTime: group?.from ?? sub.visitTime,
      visitEndTime: group?.to ?? sub.visitEndTime,
    }, now).toUpperCase();
  };

  const visibleDeliveries = mySubscriptions
    .filter((sub) => {
      const days = daysOf(sub);
      return (days.length === 0 || days.includes(selectedDay)) && (!sub.startDate || sub.startDate <= dateKey(selectedDate));
    })
    .map((sub) => {
      const record = recordsBySubscription.get(sub.id);
      const visit = statusOf(sub, record);
      return { ...sub, visit, record, windowStart: startOf(sub) };
    })
    .sort((a, b) => {
      const progress = compareResidentDeliveryProgress(
        { phase: a.visit, arrivedAt: a.record?.arrivedAt },
        { phase: b.visit, arrivedAt: b.record?.arrivedAt },
      );
      return progress || a.windowStart - b.windowStart;
    });

  const activeRequest = null;

  const closeDrawer = () => setSelectedSubscription(null);

  const handleSubscriptionClick = (subscription) => {
    if (onViewSubscription) onViewSubscription(subscription);
    else setSelectedSubscription(subscription);
  };

  const handleChatClick = () => toast.info(`Opening chat with ${selectedSubscription?.visitorName}...`);
  const handleCallClick = () => toast.info(`Calling ${selectedSubscription?.visitorName}...`);

  const handleApproveArrival = async (subscriptionId, visitorName, e) => {
    e.stopPropagation();
    try {
      await onDeliveryAction?.(Number(subscriptionId), 'COMPLETED');
      toast.success(`Delivery completed. Attendance marked for ${visitorName}.`, { duration: 3000 });
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleDeclineArrival = (subscriptionId, visitorName, e) => {
    e.stopPropagation();
    onDeliveryAction?.(Number(subscriptionId), 'DECLINED');
    toast.error(`Arrival declined for ${visitorName}. No attendance marked.`, { duration: 3000 });
  };

  const handleDeclineCompletion = (subscriptionId, visitorName, e) => {
    e.stopPropagation();
    onDeliveryAction?.(Number(subscriptionId), 'DECLINED');
    toast.error(`Service declined. ${visitorName} has been notified.`, { duration: 4000 });
  };

  const handleConfirmCompletion = (subscriptionId, visitorName, e) => {
    e.stopPropagation();
    onDeliveryAction?.(Number(subscriptionId), 'COMPLETED');
    toast.success(`Service confirmed! ${visitorName} has been notified.`, { duration: 4000 });
  };

  const handleCancelOos = async () => {
    try {
      if (onCancelOutOfStation) await onCancelOutOfStation();
      onOutOfStationChange({ active: false, selectedDates: [], serviceDecisions: [] });
      toast.success('Out of Station cancelled. Services resumed.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Cancel nahi ho saka');
    }
  };

  return (
    <div className="p-6 space-y-6 pb-24">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold uppercase text-slate-900">Hello{displayName ? `, ${displayName}` : ''} ☀️</h1>
          <p className="text-slate-500 text-sm">{displayAddress || 'Address not added'}</p>
        </div>
      </div>

      {/* Out of Station Status Banner */}
      {outOfStation.active && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border-2 border-red-200 bg-red-50 p-4"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
              <span className="font-bold text-red-700 text-sm">Out of Station</span>
            </div>
            <button onClick={handleCancelOos} className="text-xs text-red-500 underline">
              Cancel
            </button>
          </div>
          <p className="text-xs text-red-600 mb-3">{formatOosDates(outOfStation.selectedDates)}</p>

          {outOfStation.serviceDecisions.length === 0 ? (
            <p className="text-xs text-amber-700 font-medium">All services running normally.</p>
          ) : (
            <div className="space-y-2">
              {outOfStation.serviceDecisions.map((d) => (
                <div key={d.subscriptionId + ':' + d.date} className="flex items-center gap-2 p-2.5 bg-white rounded-xl border border-red-100">
                  <Initials name={d.visitorName} className="w-7 h-7 rounded-full flex-shrink-0 text-[10px]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{d.serviceType}</p>
                    {d.action === 'alternate' && d.neighbourName ? (
                      <p className="text-[11px] text-blue-600 flex items-center gap-1">
                        <ArrowRight className="w-3 h-3" />
                        {d.neighbourName}
                      </p>
                    ) : (
                      <p className="text-[11px] text-red-600">Paused</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-400 mt-2">Manage in the Schedule tab.</p>
        </motion.div>
      )}

      {/* OOS quick-action — only when not active */}
      {!outOfStation.active && onGoToSchedule && (
        <button
          onClick={onGoToSchedule}
          className="w-full flex items-center gap-3 p-3.5 bg-white border border-slate-200 rounded-2xl shadow-sm hover:border-red-300 hover:bg-red-50/30 transition-all text-left"
        >
          <span className="w-9 h-9 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
            <CalendarIcon className="w-4 h-4 text-red-600" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-800">Out of Station</p>
            <p className="text-xs text-slate-500">Plan ahead — pause or redirect deliveries</p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
      )}

      {/* Day selector: this week with real dates */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {weekDays.map((d, i) => (
          <button
            key={i}
            onClick={() => setSelectedIndex(i)}
            className={`flex-shrink-0 rounded-xl border px-4 py-2 text-center ${
              selectedIndex === i ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <span className="block text-xs font-semibold">{dayChips[i]}</span>
            <span className="block text-base font-bold">{d.getDate()}</span>
          </button>
        ))}
      </div>

      {/* Upcoming Deliveries */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold text-slate-900">{isPast ? 'Past Deliveries' : 'Upcoming Deliveries'}</h2>
          <Badge className="bg-blue-50 text-blue-600 border-0">{visibleDeliveries.length} Services</Badge>
        </div>

        {mySubscriptions.length > 0 && visibleDeliveries.length === 0 ? (
          <div className="p-8 bg-white rounded-2xl border border-slate-100 text-center text-sm text-slate-500">
            No deliveries on {selectedDay}, {selectedDateText}.
          </div>
        ) : mySubscriptions.length === 0 ? (
          <div className="p-8 bg-white rounded-2xl border border-slate-100 text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="font-bold text-slate-900 mb-1">No Upcoming Deliveries</h3>
            <p className="text-sm text-slate-500 mb-4">Start by requesting a service</p>
            <Button onClick={() => onRequestService('New')} className="bg-blue-600 text-white">
              Request Service
            </Button>
          </div>
        ) : (
          <div className="grid items-start gap-3 md:grid-cols-2">
            {visibleDeliveries.map((delivery, index) => {
              const hasPendingArrival = isToday && delivery.visit === 'ARRIVED';
              const hasPendingCompletion = pendingCompletions.includes(delivery.id);

              // service time started (or visitor on the way / arrived): big green card, like the visitor's Current Task
              if (['STARTED', 'ON_THE_WAY', 'ARRIVED'].includes(delivery.visit)) {
                const label = delivery.visit === 'ARRIVED' ? 'Arrived' : delivery.visit === 'ON_THE_WAY' ? 'On the way' : 'Time started';
                const liveDelivery = isToday ? delivery.record : undefined;
                return (
                  <motion.div
                    key={`${delivery.id}-${dateKey(selectedDate)}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => delivery.visit !== 'ARRIVED' && handleSubscriptionClick(delivery)}
                    className="rounded-2xl bg-green-600 p-5 text-white shadow-md md:col-span-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm">{label}</span>
                      <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
                        {delivery.windowStart.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="mt-3 text-xl font-bold uppercase">{delivery.visitorName}</p>
                    {productText(delivery) && <p className="mt-3 text-sm">{productText(delivery)}</p>}
                    <div className="mt-3 space-y-2 text-sm">
                      <p className="flex items-center gap-2">
                        <Clock className="h-4 w-4 flex-shrink-0" />
                        {selectedDateText} • {timeText(delivery)}
                      </p>
                      <p className="flex items-center gap-2">
                        <Package className="h-4 w-4 flex-shrink-0" />
                        {delivery.serviceType}
                      </p>
                    </div>

                    {liveDelivery && !liveDelivery.isSkipped && (
                      <div className="mt-4 rounded-xl bg-white p-3" onClick={(event) => event.stopPropagation()}>
                        <DeliveryInstruction
                          key={`${liveDelivery.subscriptionId}-${liveDelivery.attendanceDate}`}
                          delivery={liveDelivery}
                          onSaveNote={onSaveNote}
                        />
                      </div>
                    )}

                    <div className="mt-4">
                      {delivery.visit === 'ARRIVED' ? (
                        <>
                          <p className="mb-3 flex items-center gap-2 rounded-xl bg-white/15 p-2.5 text-sm font-medium">
                            <Bell className="h-4 w-4" /> Service provider has arrived
                          </p>
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              onClick={(e) => handleApproveArrival(delivery.id, delivery.visitorName, e)}
                              className="flex items-center justify-center gap-2 rounded-full border border-white py-2.5 text-sm font-semibold"
                            >
                              <CheckCircle2 className="h-4 w-4" /> OK
                            </button>
                            <button
                              onClick={(e) => handleDeclineArrival(delivery.id, delivery.visitorName, e)}
                              className="flex items-center justify-center gap-2 rounded-full border border-white py-2.5 text-sm font-semibold"
                            >
                              <XCircle className="h-4 w-4" /> Decline
                            </button>
                          </div>
                        </>
                      ) : delivery.visit === 'ON_THE_WAY' ? (
                        <p className="flex items-center justify-center gap-2 rounded-xl bg-white/15 py-2.5 text-sm font-semibold">
                          <Navigation className="h-4 w-4" /> Visitor is on the way
                        </p>
                      ) : (
                        <p className="rounded-xl bg-white/15 py-2.5 text-center text-sm font-semibold">
                          Waiting for the visitor to start the trip
                        </p>
                      )}
                    </div>
                  </motion.div>
                );
              }

              return (
                <motion.div
                  key={`${delivery.id}-${dateKey(selectedDate)}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`p-4 bg-white border rounded-2xl shadow-sm transition-all ${
                    hasPendingArrival
                      ? 'border-blue-400 bg-blue-50/30'
                      : hasPendingCompletion
                        ? 'border-green-400 bg-green-50/30'
                        : delivery.visit === 'STARTED'
                          ? 'border-green-500 bg-green-50'
                          : delivery.visit === 'DELAYED'
                            ? 'border-red-200 bg-red-50/40'
                            : 'border-slate-100'
                  }`}
                >
                  <div
                    onClick={() => !hasPendingArrival && !hasPendingCompletion && handleSubscriptionClick(delivery)}
                    className={`${!hasPendingArrival && !hasPendingCompletion ? 'cursor-pointer' : ''}`}
                  >
                    <div className="flex items-start gap-4">
                      <Initials name={delivery.visitorName} className="w-11 h-11 rounded-full text-sm" />
                      <div className="flex-1">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <h3 className="font-bold text-slate-900">{delivery.serviceType}</h3>
                            <p className="text-xs font-medium uppercase text-slate-500 mt-0.5">{delivery.visitorName}</p>
                          </div>
                          {delivery.visit === 'ARRIVED' ? (
                            <Badge className="bg-orange-100 text-orange-700 border-0 text-xs animate-pulse">Arrived</Badge>
                          ) : delivery.visit === 'ON_THE_WAY' ? (
                            <Badge className="bg-orange-100 text-orange-700 border-0 text-xs animate-pulse">On the way</Badge>
                          ) : delivery.visit === 'STARTED' ? (
                            <Badge className="bg-green-100 text-green-700 border-0 text-xs">Time started</Badge>
                          ) : delivery.visit === 'COMPLETED' ? (
                            <Badge className="bg-emerald-100 text-emerald-700 border-0 text-xs">Completed</Badge>
                          ) : delivery.visit === 'DECLINED' ? (
                            <Badge className="bg-slate-100 text-slate-600 border-0 text-xs">Declined</Badge>
                          ) : delivery.visit === 'DELAYED' ? (
                            <Badge className="bg-red-100 text-red-700 border-0 text-xs">Delayed</Badge>
                          ) : delivery.visit === 'LOADING' ? (
                            <Badge className="bg-slate-100 text-slate-500 border-0 text-xs">Checking...</Badge>
                          ) : (
                            <Badge className="bg-blue-50 text-blue-600 border-0 text-xs">Upcoming</Badge>
                          )}
                        </div>

                        {(() => {
                          if (!outOfStation.active) return null;
                          const d = outOfStation.serviceDecisions.find((x) => x.subscriptionId === delivery.id && x.date === dateKey(selectedDate));
                          if (!d) return null;
                          if (d.action === 'alternate' && d.coverageStatus !== 'ACCEPTED') {
                            return <p className="mb-2 text-xs text-slate-600">Coverage {(d.coverageStatus || 'PENDING').toLowerCase()}</p>;
                          }
                          if (d.action === 'alternate' && d.neighbourName)
                            return (
                              <div className="flex items-center gap-1.5 mb-2 p-2 bg-blue-50 rounded-lg border border-blue-100">
                                <ArrowRight className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                                <span className="text-xs text-blue-700 font-medium">
                                  → {d.neighbourName} · {d.neighbourPhone}
                                </span>
                              </div>
                            );
                          return (
                            <div className="flex items-center gap-1.5 mb-2 p-2 bg-red-50 rounded-lg border border-red-100">
                              <AlertTriangle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
                              <span className="text-xs text-red-700 font-medium">Service paused — out of station</span>
                            </div>
                          );
                        })()}

                        {productText(delivery) && <p className="mt-2 text-sm text-slate-700">{productText(delivery)}</p>}
                        {!hasPendingArrival && !hasPendingCompletion && !outOfStation.active && (
                          <div
                            className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2 ${
                              delivery.visit === 'STARTED'
                                ? 'bg-green-100 text-green-700'
                                : delivery.visit === 'DELAYED'
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            <Clock className="w-4 h-4 flex-shrink-0" />
                            <span className="text-sm font-semibold">
                              {selectedDateText} • {timeText(delivery)}
                            </span>
                          </div>
                        )}
                      </div>
                      {!hasPendingArrival && !hasPendingCompletion && <ChevronRight className="w-5 h-5 text-slate-300" />}
                    </div>
                  </div>

                  {hasPendingArrival && (
                    <div className="mt-4 pt-4 border-t border-blue-200">
                      <div className="flex items-center gap-2 mb-3 p-2 bg-blue-100 rounded-lg">
                        <Bell className="w-4 h-4 text-blue-700" />
                        <span className="text-sm font-medium text-blue-900">Service provider has arrived at {delivery.visitTime}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <Button
                          onClick={(e) => handleApproveArrival(delivery.id, delivery.visitorName, e)}
                          className="bg-green-600 hover:bg-green-700 text-white"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          OK
                        </Button>
                        <Button
                          onClick={(e) => handleDeclineArrival(delivery.id, delivery.visitorName, e)}
                          variant="outline"
                          className="border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <XCircle className="w-4 h-4 mr-2" />
                          Decline
                        </Button>
                      </div>
                    </div>
                  )}

                  {hasPendingCompletion && (
                    <div className="mt-4 pt-4 border-t border-green-200">
                      <div className="flex items-center gap-2 mb-3 p-2 bg-green-100 rounded-lg">
                        <CheckCircle2 className="w-4 h-4 text-green-700" />
                        <span className="text-sm font-medium text-green-900">{delivery.visitorName} has completed the service!</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <Button
                          onClick={(e) => handleConfirmCompletion(delivery.id, delivery.visitorName, e)}
                          className="bg-green-600 hover:bg-green-700 text-white"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          Confirm
                        </Button>
                        <Button
                          onClick={(e) => handleDeclineCompletion(delivery.id, delivery.visitorName, e)}
                          variant="outline"
                          className="border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <XCircle className="w-4 h-4 mr-2" />
                          Decline
                        </Button>
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Now */}
      {activeRequest && (
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }}>
          <h2 className="text-lg font-bold text-slate-900 mb-3">Active Now</h2>
          <Card className="p-5 border-l-4 border-l-green-500 relative overflow-hidden">
            <div className="flex justify-between items-start z-10 relative">
              <div>
                <Badge className="bg-green-100 text-green-700 border-0 mb-2">In Progress</Badge>
                <h3 className="font-bold text-lg text-slate-900">{activeRequest.title}</h3>
                <p className="text-sm text-slate-500 mt-1">Visitor: {activeRequest.residentName}</p>
              </div>
              <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-slate-600" />
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Visitor Info Drawer */}
      <Drawer open={!!selectedSubscription} onOpenChange={(open) => !open && closeDrawer()}>
        <DrawerContent className="mx-auto max-w-lg">
          <DrawerHeader className="text-left">
            <div className="flex items-center gap-4 mb-4">
              <Initials name={selectedSubscription?.visitorName} className="w-16 h-16 rounded-full text-xl" />
              <div className="flex-1">
                <DrawerTitle className="text-xl">{selectedSubscription?.visitorName}</DrawerTitle>
                <DrawerDescription>{selectedSubscription?.serviceType}</DrawerDescription>
              </div>
              <div className="flex gap-2">
                <button
                  className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center text-blue-600"
                  onClick={handleChatClick}
                >
                  <MessageSquare className="w-5 h-5" />
                </button>
                <button
                  className="w-10 h-10 bg-green-50 rounded-full flex items-center justify-center text-green-600"
                  onClick={handleCallClick}
                >
                  <Phone className="w-5 h-5" />
                </button>
              </div>
            </div>
          </DrawerHeader>
          <div className="p-4 space-y-3">
            <div className="p-3 bg-slate-50 rounded-xl text-sm text-slate-600 space-y-1">
              <p>
                Schedule: <span className="font-semibold text-slate-900">{selectedSubscription?.schedule}</span>
              </p>
              <p>
                Service Time:{' '}
                <span className="font-semibold text-slate-900">
                  {selectedSubscription?.visitTime} – {selectedSubscription?.visitEndTime}
                </span>
              </p>
              <p>
                Address: <span className="font-semibold text-slate-900">{selectedSubscription?.residentAddress}</span>
              </p>
            </div>
          </div>
          <DrawerFooter className="pt-2">
            <Button variant="outline" onClick={closeDrawer}>
              Close
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
};
