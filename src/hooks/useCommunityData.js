'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getProviderByUserId } from '@/services/shiftService';
import { readProviderId } from '@/utils/apiHelpers';
import { millisecondsUntilDeliveryWindowChanges } from '@/utils/deliveryTime';
import {
  getNotifications,
  markNotificationRead,
  dismissNotification,
  getAlternates,
  addAlternate,
  removeAlternate,
  getOutOfStationPeriods,
  createOutOfStation,
  cancelOutOfStation,
  getResidentSubscriptions,
  getProviderSubscriptions,
  getResidentDeliveries,
  getProviderDeliveries,
  updateDeliveryStatus,
  startTrip,
  reportNear,
  saveResidentNote,
  getAlternateInvitations,
  getNearbyResidents,
  sendAlternateInvitation,
  respondAlternateInvitation,
  cancelAlternateInvitation,
  saveOutOfStationDecisions,
  getOutOfStationDecisions,
  getCoverageRequests,
  updateCoverageRequest,
  updateCoverageBatch,
  getNearbyProviders,
} from '@/services/communityService';

/** Loads and mutates the MySQL-backed community features for the signed-in user. */
export function useCommunityData(user) {
  const [providerId, setProviderId] = useState(user?.providerId ?? null);
  const [notifications, setNotifications] = useState([]);
  const [alternates, setAlternates] = useState([]);
  const [outOfStation, setOutOfStation] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [, refreshDeliveryPhases] = useState(0);
  const [alternateInvitations, setAlternateInvitations] = useState([]);
  const [coverageRequests, setCoverageRequests] = useState([]);
  const [outOfStationDecisions, setOutOfStationDecisions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // id of the newest notification this screen has already seen (to pop a toast only for NEW ones)
  const lastSeenNotification = useRef(null);

  useEffect(() => {
    if (!deliveries.length) return;
    let timer;
    const schedule = () => {
      timer = window.setTimeout(() => {
        refreshDeliveryPhases((version) => version + 1);
        schedule();
      }, millisecondsUntilDeliveryWindowChanges(deliveries));
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [deliveries]);

  const reload = useCallback(
    async (silent = false) => {
      if (!user?.userId) return;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        let pId = providerId;
        if (user.role === 'PROVIDER' && !pId) {
          const profile = await getProviderByUserId(user.userId);
          pId = readProviderId(profile) || null;
          setProviderId(pId);
        }
        const results = await Promise.allSettled([
          getNotifications(user.userId),
          getAlternates(user.userId),
          getOutOfStationPeriods(user.userId),
          getAlternateInvitations(user.userId),
          getCoverageRequests(user.userId),
          user.role === 'RESIDENT' ? getResidentSubscriptions(user.userId) : pId ? getProviderSubscriptions(pId) : Promise.resolve([]),
          user.role === 'RESIDENT' ? getResidentDeliveries(user.userId) : pId ? getProviderDeliveries(pId) : Promise.resolve([]),
        ]);
        const [n, a, o, inv, coverage, s, d] = results;
        if (n.status === 'fulfilled') {
          setNotifications(n.value);
          const newest = n.value.reduce((m, x) => Math.max(m, Number(x.notificationId)), 0);
          if (lastSeenNotification.current === null)
            lastSeenNotification.current = newest; // first load: no toasts
          else if (newest > lastSeenNotification.current) {
            const seen = lastSeenNotification.current;
            n.value
              .filter((x) => Number(x.notificationId) > seen && !x.isRead)
              .sort((a, b) => Number(a.notificationId) - Number(b.notificationId))
              .forEach((x) => toast(x.title, { description: x.message, duration: 6000 }));
            lastSeenNotification.current = newest;
          }
        }
        if (a.status === 'fulfilled') setAlternates(a.value);
        if (o.status === 'fulfilled') {
          setOutOfStation(o.value);
          const activePeriods = o.value.filter((x) => String(x.status).toUpperCase() === 'ACTIVE');
          const decisionLists = await Promise.allSettled(activePeriods.map((x) => getOutOfStationDecisions(x.oosId)));
          setOutOfStationDecisions(decisionLists.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])));
        }
        if (inv.status === 'fulfilled') setAlternateInvitations(inv.value);
        if (coverage.status === 'fulfilled') setCoverageRequests(coverage.value);
        if (s.status === 'fulfilled') setSubscriptions(s.value);
        if (d.status === 'fulfilled') setDeliveries(d.value);
        const failed = results.find((r) => r.status === 'rejected');
        if (failed && !silent)
          setError(failed.reason instanceof Error ? failed.reason.message : 'Some community data could not be loaded.');
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Community data could not be loaded.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [user, providerId],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  // LIVE UPDATES: ask the server every 4 seconds (only while the tab is visible) and again the moment the tab
  // is opened / the window gets focus again - so notifications, requests and visit status appear at once,
  // without reloading the app.
  useEffect(() => {
    if (!user?.userId) return;
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        await reload(true);
      } finally {
        busy = false;
      }
    };
    const timer = window.setInterval(tick, 4000);
    const onWake = () => {
      void tick();
    };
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

  const markRead = useCallback(
    async (id) => {
      if (!user) return;
      await markNotificationRead(id, user.userId);
      setNotifications((v) => v.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n)));
    },
    [user],
  );
  const dismiss = useCallback(
    async (id) => {
      if (!user) return;
      await dismissNotification(id, user.userId);
      setNotifications((v) => v.filter((n) => n.notificationId !== id));
    },
    [user],
  );
  const saveAlternate = useCallback(
    async (value) => {
      if (!user) throw new Error('Please sign in first.');
      await addAlternate({
        userId: user.userId,
        userRole: user.role,
        ...value,
        alternateType: user.role === 'RESIDENT' ? 'NEIGHBOUR' : 'BACKUP',
      });
      await reload();
    },
    [user, reload],
  );
  const deleteAlternate = useCallback(
    async (id) => {
      if (!user) return;
      await removeAlternate(id, user.userId);
      setAlternates((v) => v.filter((a) => a.alternateId !== id));
      await reload(true);
    },
    [user, reload],
  );
  const saveOutOfStation = useCallback(
    async (value) => {
      if (!user) throw new Error('Please sign in first.');
      const { decisions = [], ...period } = value;
      const created = await createOutOfStation({
        userId: user.userId,
        userRole: user.role,
        ...period,
        hasDecisions: decisions.some((decision) => decision.action === 'ALTERNATE'),
      });
      const oosId = Number(created.oosId);
      try {
        if (oosId && decisions.length) await saveOutOfStationDecisions(oosId, user.userId, decisions);
      } catch (error) {
        if (oosId) await cancelOutOfStation(oosId, user.userId).catch(() => undefined);
        throw error;
      }
      await reload();
    },
    [user, reload],
  );
  const cancelOut = useCallback(
    async (id) => {
      if (!user) return;
      await cancelOutOfStation(id, user.userId);
      setOutOfStation((v) => v.filter((x) => x.oosId !== id));
    },
    [user],
  );

  const userId = user?.userId;
  const loadNearbyProviders = useCallback((radiusKm) =>
    userId ? getNearbyProviders(userId, radiusKm) : Promise.resolve([]), [userId]);
  const loadNearbyResidents = useCallback((radiusKm) =>
    userId ? getNearbyResidents(userId, radiusKm) : Promise.resolve([]), [userId]);
  const inviteAlternate = useCallback(
    async (inviteeId, radiusKm) => {
      if (!user) throw new Error('Please sign in first.');
      await sendAlternateInvitation(user.userId, inviteeId, radiusKm);
      await reload();
    },
    [user, reload],
  );
  const respondToAlternateInvitation = useCallback(
    async (id, status) => {
      if (!user) return;
      try {
        await respondAlternateInvitation(id, user.userId, status);
      } finally {
        await reload(true);
      }
    },
    [user, reload],
  );

  const cancelInvitation = useCallback(
    async (id) => {
      if (!user) throw new Error('Please sign in first.');
      try {
        await cancelAlternateInvitation(id, user.userId);
      } finally {
        await reload(true);
      }
    },
    [user, reload],
  );

  const respondToCoverage = useCallback(
    async (decisionIds, status) => {
      if (!user) throw new Error('Please sign in first.');
      try {
        if (decisionIds.length === 1) {
          await updateCoverageRequest(decisionIds[0], user.userId, status);
        } else {
          await updateCoverageBatch(decisionIds, user.userId, status);
        }
      } finally {
        await reload(true);
      }
    },
    [user, reload],
  );

  const updateDelivery = useCallback(
    async (subscriptionId, status, visitDate, notes) => {
      await updateDeliveryStatus(subscriptionId, status, visitDate, notes);
      await reload(true);
    },
    [reload],
  );
  // visitor: Navigate was tapped / the 10-minute alert / resident: instruction for the visitor
  const beginTrip = useCallback(
    async (subscriptionId) => {
      await startTrip(subscriptionId);
      await reload(true);
    },
    [reload],
  );
  const notifyNear = useCallback(
    async (subscriptionId, etaMinutes) => {
      const r = await reportNear(subscriptionId, etaMinutes);
      await reload(true);
      return Boolean(r?.sent);
    },
    [reload],
  );
  const saveNote = useCallback(
    async (subscriptionId, text, date) => {
      await saveResidentNote(subscriptionId, text, date);
      await reload(true);
    },
    [reload],
  );

  const unreadCount = useMemo(() => notifications.filter((n) => !Boolean(n.isRead)).length, [notifications]);
  const coverageNotifications = useMemo(() => {
    const groups = new Map();
    for (const request of coverageRequests) {
      if (request.senderId !== Number(user?.userId) && request.recipientId !== Number(user?.userId)) continue;
      const key = request.oosId == null
        ? String(request.decisionId)
        : [request.oosId, request.recipientId, String(request.serviceDate).slice(0, 10), request.status].join(':');
      if (!groups.has(key)) groups.set(key, { key, request, services: [] });
      groups.get(key).services.push(request);
    }
    return Array.from(groups.values(), (group) => ({
      ...group,
      services: group.services.sort((a, b) => a.decisionId - b.decisionId),
    }));
  }, [coverageRequests, user?.userId]);
  const pendingCoverageCount = coverageNotifications.filter(({ request }) =>
    request.recipientId === Number(user?.userId) && request.status === 'PENDING',
  ).length;
  return {
    providerId,
    notifications,
    alternates,
    outOfStation,
    outOfStationDecisions,
    subscriptions,
    deliveries,
    alternateInvitations,
    sentAlternateInvitations: alternateInvitations.filter((i) => i.requesterId === Number(user?.userId)),
    invitationStatuses: alternateInvitations.reduce((statuses, invitation) => {
      const otherId = invitation.requesterId === Number(user?.userId) ? invitation.inviteeId : invitation.requesterId;
      const current = statuses.get(otherId);
      if (!current || invitation.status === 'ACCEPTED' || (invitation.status === 'PENDING' && current !== 'ACCEPTED')) {
        statuses.set(otherId, invitation.status);
      }
      return statuses;
    }, new Map()),
    cancelInvitation,
    coverageNotifications,
    pendingCoverageCount,
    assignedCoverage: coverageRequests.filter((request) => request.recipientId === Number(user?.userId) && request.status === 'ACCEPTED'),
    deliveryRedirects: coverageRequests.filter((request) =>
      request.providerUserId === Number(user?.userId) && request.senderRole === 'RESIDENT' && request.status === 'ACCEPTED'),
    respondToCoverage,
    loadNearbyProviders,
    loading,
    error,
    unreadCount,
    reload,
    markRead,
    dismiss,
    saveAlternate,
    deleteAlternate,
    saveOutOfStation,
    cancelOut,
    loadNearbyResidents,
    inviteAlternate,
    respondToAlternateInvitation,
    updateDelivery,
    beginTrip,
    notifyNear,
    saveNote,
  };
}
