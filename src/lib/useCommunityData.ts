'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api, readProviderId } from './api';
import {
  getNotifications, markNotificationRead, dismissNotification,
  getAlternates, addAlternate, removeAlternate,
  getOutOfStationPeriods, createOutOfStation, cancelOutOfStation,
  getResidentSubscriptions, getProviderSubscriptions,
  getResidentDeliveries, getProviderDeliveries, updateDeliveryStatus, startTrip, reportNear, saveResidentNote,
  type NotificationDto, type AlternateDto, type OutOfStationDto,
  type SubscriptionDto, type DeliveryDto,
  getAlternateInvitations, getNearbyResidents, sendAlternateInvitation, respondAlternateInvitation, saveOutOfStationDecisions, getOutOfStationDecisions,
  type AlternateInvitationDto, type NearbyResidentDto, type OutOfStationDecisionDto,
  getNearbyProviders, type NearbyProviderDto,
} from './communityApi';
import type { SessionUser } from './api';

/** Loads and mutates the MySQL-backed community features for the signed-in user. */
export function useCommunityData(user: SessionUser | null) {
  const [providerId, setProviderId] = useState<number | null>(user?.providerId ?? null);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [alternates, setAlternates] = useState<AlternateDto[]>([]);
  const [outOfStation, setOutOfStation] = useState<OutOfStationDto[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionDto[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryDto[]>([]);
  const [alternateInvitations, setAlternateInvitations] = useState<AlternateInvitationDto[]>([]);
  const [nearbyResidents, setNearbyResidents] = useState<NearbyResidentDto[]>([]);
  const [outOfStationDecisions, setOutOfStationDecisions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // id of the newest notification this screen has already seen (to pop a toast only for NEW ones)
  const lastSeenNotification = useRef<number | null>(null);

  const reload = useCallback(async (silent = false) => {
    if (!user?.userId) return;
    if (!silent) { setLoading(true); setError(null); }
    try {
      let pId = providerId;
      if (user.role === 'PROVIDER' && !pId) {
        const profile = await api<any>(`/api/serviceprovider/user/${user.userId}`);
        pId = readProviderId(profile) || null;
        setProviderId(pId);
      }
      const results = await Promise.allSettled([
        getNotifications(user.userId), getAlternates(user.userId),
        getOutOfStationPeriods(user.userId),
        getAlternateInvitations(user.userId),
        user.role === 'RESIDENT' ? getResidentSubscriptions(user.userId) : pId ? getProviderSubscriptions(pId) : Promise.resolve([]),
        user.role === 'RESIDENT' ? getResidentDeliveries(user.userId) : pId ? getProviderDeliveries(pId) : Promise.resolve([]),
      ] as const);
      const [n, a, o, inv, s, d] = results;
      if (n.status === 'fulfilled') {
        setNotifications(n.value);
        const newest = n.value.reduce((m, x) => Math.max(m, Number(x.notificationId)), 0);
        if (lastSeenNotification.current === null) lastSeenNotification.current = newest;      // first load: no toasts
        else if (newest > lastSeenNotification.current) {
          const seen = lastSeenNotification.current;
          n.value.filter(x => Number(x.notificationId) > seen && !x.isRead)
            .sort((a, b) => Number(a.notificationId) - Number(b.notificationId))
            .forEach(x => toast(x.title, { description: x.message, duration: 6000 }));
          lastSeenNotification.current = newest;
        }
      }
      if (a.status === 'fulfilled') setAlternates(a.value);
      if (o.status === 'fulfilled') {
        setOutOfStation(o.value);
        const activePeriods = o.value.filter(x => String(x.status).toUpperCase() === 'ACTIVE');
        const decisionLists = await Promise.allSettled(activePeriods.map(x => getOutOfStationDecisions(x.oosId)));
        setOutOfStationDecisions(decisionLists.flatMap(r => r.status === 'fulfilled' ? r.value : []));
      }
      if (inv.status === 'fulfilled') setAlternateInvitations(inv.value);
      if (s.status === 'fulfilled') setSubscriptions(s.value);
      if (d.status === 'fulfilled') setDeliveries(d.value);
      const failed = results.find(r => r.status === 'rejected') as PromiseRejectedResult | undefined;
      if (failed && !silent) setError(failed.reason instanceof Error ? failed.reason.message : 'Some community data could not be loaded.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Community data could not be loaded.'); }
    finally { if (!silent) setLoading(false); }
  }, [user, providerId]);

  useEffect(() => { void reload(); }, [reload]);

  // LIVE UPDATES: ask the server every 4 seconds (only while the tab is visible) and again the moment the tab
  // is opened / the window gets focus again - so notifications, requests and visit status appear at once,
  // without reloading the app.
  useEffect(() => {
    if (!user?.userId) return;
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      try { await reload(true); } finally { busy = false; }
    };
    const timer = window.setInterval(tick, 4000);
    const onWake = () => { void tick(); };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    window.addEventListener('online', onWake);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('online', onWake);
    };
  }, [user?.userId, reload]);

  const markRead = useCallback(async (id: number) => {
    if (!user) return;
    await markNotificationRead(id, user.userId);
    setNotifications(v => v.map(n => n.notificationId === id ? { ...n, isRead: true } : n));
  }, [user]);
  const dismiss = useCallback(async (id: number) => {
    if (!user) return;
    await dismissNotification(id, user.userId);
    setNotifications(v => v.filter(n => n.notificationId !== id));
  }, [user]);
  const saveAlternate = useCallback(async (value: { name: string; phone: string; address?: string; locationNote?: string }) => {
    if (!user) throw new Error('Please sign in first.');
    await addAlternate({ userId: user.userId, userRole: user.role, ...value, alternateType: user.role === 'RESIDENT' ? 'NEIGHBOUR' : 'BACKUP' });
    await reload();
  }, [user, reload]);
  const deleteAlternate = useCallback(async (id: number) => {
    if (!user) return;
    await removeAlternate(id, user.userId); setAlternates(v => v.filter(a => a.alternateId !== id));
  }, [user]);
  const saveOutOfStation = useCallback(async (value: { startDate: string; endDate: string; action: 'PAUSE' | 'ALTERNATE'; alternateId?: number; decisions?: OutOfStationDecisionDto[] }) => {
    if (!user) throw new Error('Please sign in first.');
    const { decisions = [], ...period } = value;
    const created = await createOutOfStation({ userId: user.userId, userRole: user.role, ...period });
    const oosId = Number(created.oosId);
    try {
      if (oosId && decisions.length) await saveOutOfStationDecisions(oosId, user.userId, decisions);
    } catch (error) {
      if (oosId) await cancelOutOfStation(oosId, user.userId).catch(() => undefined);
      throw error;
    }
    await reload();
  }, [user, reload]);
  const cancelOut = useCallback(async (id: number) => {
    if (!user) return;
    await cancelOutOfStation(id, user.userId); setOutOfStation(v => v.filter(x => x.oosId !== id));
  }, [user]);

  const [nearbyProviders, setNearbyProviders] = useState<NearbyProviderDto[]>([]);
  const loadNearbyProviders = useCallback(async () => { if (!user) return []; const rows = await getNearbyProviders(user.userId); setNearbyProviders(rows); return rows; }, [user]);
  const loadNearbyResidents = useCallback(async () => { if (!user) return []; const rows = await getNearbyResidents(user.userId, (user.alertRadiusMeters ?? 2000) / 1000); setNearbyResidents(rows); return rows; }, [user]);
  const inviteAlternate = useCallback(async (inviteeId: number) => { if (!user) throw new Error('Please sign in first.'); await sendAlternateInvitation(user.userId, inviteeId); await reload(); }, [user, reload]);
  const respondToAlternateInvitation = useCallback(async (id: number, status: 'ACCEPTED'|'REJECTED') => { if (!user) return; await respondAlternateInvitation(id, user.userId, status); await reload(); }, [user, reload]);

  const updateDelivery = useCallback(async (subscriptionId: number, status: 'ON_THE_WAY' | 'ARRIVED' | 'APPROVED' | 'COMPLETED' | 'DECLINED', visitDate?: string, notes?: string) => {
    await updateDeliveryStatus(subscriptionId, status, visitDate, notes);
    await reload(true);
  }, [reload]);
  // visitor: Navigate was tapped / the 10-minute alert / resident: instruction for the visitor
  const beginTrip = useCallback(async (subscriptionId: number) => { await startTrip(subscriptionId); await reload(true); }, [reload]);
  const notifyNear = useCallback(async (subscriptionId: number, etaMinutes: number) => { const r = await reportNear(subscriptionId, etaMinutes); await reload(true); return Boolean(r?.sent); }, [reload]);
  const saveNote = useCallback(async (subscriptionId: number, text: string) => { await saveResidentNote(subscriptionId, text); await reload(true); }, [reload]);

  const unreadCount = useMemo(() => notifications.filter(n => !Boolean(n.isRead)).length, [notifications]);
  return { providerId, notifications, alternates, outOfStation, outOfStationDecisions, subscriptions, deliveries, alternateInvitations, nearbyResidents, nearbyProviders, loadNearbyProviders, loading, error, unreadCount,
    reload, markRead, dismiss, saveAlternate, deleteAlternate, saveOutOfStation, cancelOut, loadNearbyResidents, inviteAlternate, respondToAlternateInvitation, updateDelivery, beginTrip, notifyNear, saveNote };
}
