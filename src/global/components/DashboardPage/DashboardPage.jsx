'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { readProviderId } from '../../../lib/apiHelpers';
import { deliveryDateKey, millisecondsUntilDeliveryWindowChanges } from '../../../lib/deliveryTime';
import { useProjectCalendarVersion } from '../../../lib/useProjectClock';

import { coverageDismissalKey, getInvitationStatuses, groupCoverageNotifications } from '../../../lib/communityNotifications';
import axios from '../../../lib/axios';
import { deliveryRows } from '../../../lib/communityMappers';
import { projectDateKey } from '../../../lib/projectClock';

function dayChangeRows(rows) {
  return rows.map(row => ({
    ...row,
    changeId: row.attendanceId,
    status: 'PENDING',
    items: row.quantity == null ? [] : [{
      productId: row.attendanceId,
      productName: 'Delivery quantity',
      quantity: row.quantity
    }]
  }));
}

function decisionsFromPeriods(periods) {
  return periods.filter(period => period.subscriptionId && (['ACTIVE', 'PENDING'].includes(period.status)
    || (period.action === 'LATE' && period.status === 'DECLINED'))).flatMap(period => {
    const days = [];
    const end = new Date(`${period.endDate}T00:00:00`);
    for (const day = new Date(`${period.startDate}T00:00:00`); day <= end; day.setDate(day.getDate() + 1)) {
      days.push({
        ...period,
        decisionId: period.oosId,
        serviceDate: deliveryDateKey(day),
        action: period.action === 'PAUSE' ? 'SKIP' : period.action,
        coverageStatus: period.action === 'ALTERNATE' ? period.status === 'ACTIVE' ? 'ACCEPTED' : 'PENDING' : null
      });
    }
    return days;
  });
}

function hasRecords(result) {
  return result.status === 'fulfilled' && Array.isArray(result.value)
    && result.value.every((row) => row && typeof row === 'object' && !Array.isArray(row));
}

// Parent props come from ResidentPage (src/app/resident/page.jsx), VisitorPage (src/app/visitor/page.jsx).
export function DashboardPage({ Screen, sessionUser: user, ...screenProps }) {
  const [profile, setProfile] = useState(null);
  const projectCalendar = useProjectCalendarVersion();
  const [providerId, setProviderId] = useState(user?.providerId ?? null);
  const [notifications, setNotifications] = useState([]);
  const [alternates, setAlternates] = useState([]);
  const [outOfStation, setOutOfStation] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [serviceDayChanges, setServiceDayChanges] = useState([]);
  const [lateVisits, setLateVisits] = useState([]);
  const [extraServiceRequests, setExtraServiceRequests] = useState([]);
  const [, refreshDeliveryPhases] = useState(0);
  const [alternateInvitations, setAlternateInvitations] = useState([]);
  const [coverageRequests, setCoverageRequests] = useState([]);
  const [dismissedCoverageKeys, setDismissedCoverageKeys] = useState(() => new Set());
  const [outOfStationDecisions, setOutOfStationDecisions] = useState([]);
  const [servicePauses, setServicePauses] = useState([]);
  const [splitServices, setSplitServices] = useState([]);

  useEffect(() => {
    if (!user?.userId) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const id = user.userId;
    async function loadProfile() {
      const [accountResult, addresses, provider] = await Promise.allSettled([
        axios.get(`/user/${id}`, options),
        axios.get(`/address/user/${id}`, options),
        user.role === 'PROVIDER' ? axios.get(`/serviceprovider/user/${id}`, options) : null,
      ]);
      if (controller.signal.aborted) return;
      const account = accountResult.status === 'fulfilled' ? accountResult.value : null;
      if (!account || typeof account !== 'object' || Array.isArray(account)) return;

      setProfile((previous) => ({
        name: account.userName,
        email: account.userEmail,
        contactNo: account.contactNo,
        gender: account.gender,
        address: hasRecords(addresses)
          ? addresses.value.reduce((latest, item) => !latest || item.addressId > latest.addressId ? item : latest, null)
          : previous?.address ?? null,
        provider: provider.status === 'fulfilled' ? provider.value : previous?.provider ?? null,
      }));
    }
    void loadProfile();
    return () => controller.abort();
  }, [user?.userId, user?.role]);

  const lastSeenNotification = useRef(null);
  const reloadOrder = useRef({ started: 0, notifications: 0, deliveries: 0, serviceDayChanges: 0, lateVisits: 0, splitServices: 0, extraServiceRequests: 0, outOfStation: 0, coverage: 0 });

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
  }, [deliveries, projectCalendar]);

  const reload = useCallback(
    async () => {
      if (!user?.userId) return;
      const requestId = ++reloadOrder.current.started;
      try {
        let pId = providerId;
        if (user.role === 'PROVIDER' && !pId) {
          const profile = await axios.get(`/serviceprovider/user/${user.userId}`);
          pId = readProviderId(profile) || null;
          setProviderId(pId);
        }
        const results = await Promise.allSettled([
          axios.get(`/notification/user/${user.userId}`),
          axios.get(`/alternate/user/${user.userId}`),
          axios.get(`/outofstation/user/${user.userId}`),
          axios.get(`/alternate/invitations/user/${user.userId}`),
          axios.get(`/outofstation/delegations/${user.userId}`),
          user.role === 'RESIDENT' ? axios.get(`/subscriptions/resident/${user.userId}`) : pId ? axios.get(`/subscriptions/provider/${pId}`) : Promise.resolve([]),
          user.role === 'RESIDENT' ? axios.get(`/attendance/resident/${user.userId}`) : pId ? axios.get(`/attendance/today/${pId}`) : Promise.resolve([]),
          axios.get(`/attendance/adjustment-requests/user/${user.userId}`),
          user.role === 'RESIDENT'
            ? axios.get(`/extra-service-requests/resident/${user.userId}`)
            : pId ? axios.get(`/extra-service-requests/provider/${pId}`) : Promise.resolve([]),
          axios.get(`/outofstation/late/user/${user.userId}`),
          axios.get(`/split-service/user/${user.userId}`),
        ]);
        const [n, a, o, inv, coverage, s, d, changes, extraRequests, late, splits] = results;
        if (hasRecords(splits) && requestId > reloadOrder.current.splitServices) {
          reloadOrder.current.splitServices = requestId;
          setSplitServices(splits.value);
        }
        if (hasRecords(late) && requestId > reloadOrder.current.lateVisits) {
          reloadOrder.current.lateVisits = requestId;
          setLateVisits(late.value);
        }
        if (hasRecords(coverage) && requestId > reloadOrder.current.coverage) {
          reloadOrder.current.coverage = requestId;
          setCoverageRequests(coverage.value);
        }
        if (hasRecords(changes) && requestId > reloadOrder.current.serviceDayChanges) {
          reloadOrder.current.serviceDayChanges = requestId;
          setServiceDayChanges(dayChangeRows(changes.value));
        }
        if (hasRecords(extraRequests) && requestId > reloadOrder.current.extraServiceRequests) {
          reloadOrder.current.extraServiceRequests = requestId;
          setExtraServiceRequests(extraRequests.value);
        }
        if (hasRecords(d) && requestId > reloadOrder.current.deliveries) {
          reloadOrder.current.deliveries = requestId;
          setDeliveries(deliveryRows(d.value));
        }
        if (hasRecords(n) && requestId > reloadOrder.current.notifications) {
          reloadOrder.current.notifications = requestId;
          setNotifications(n.value);
          const newest = n.value.reduce((m, x) => Math.max(m, Number(x.notificationId)), 0);
          if (lastSeenNotification.current === null)
            lastSeenNotification.current = newest;
          else if (newest > lastSeenNotification.current) {
            const seen = lastSeenNotification.current;
            n.value
              .filter((x) => Number(x.notificationId) > seen && !x.isRead)
              .sort((a, b) => Number(a.notificationId) - Number(b.notificationId))
              .forEach((x) => toast(x.title, { description: x.message, duration: 6000 }));
            lastSeenNotification.current = newest;
          }
        }
        if (hasRecords(a)) setAlternates(a.value);
        if (hasRecords(o) && requestId > reloadOrder.current.outOfStation) {
          reloadOrder.current.outOfStation = requestId;
          setOutOfStation(o.value);
          const decisions = decisionsFromPeriods(o.value);
          setOutOfStationDecisions(decisions);
          setServicePauses(decisions.filter((decision) => decision.action === 'SKIP'));
        }
        if (hasRecords(inv)) setAlternateInvitations(inv.value);
        if (hasRecords(s)) setSubscriptions(s.value);
      } catch {
        // Keep the last loaded data so a later refresh can retry.
      }
    },
    [user, providerId],
  );

  useEffect(() => {
    void reload();
  }, [reload, projectCalendar]);

  useEffect(() => {
    if (!user?.userId) return;
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        await reload();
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
      await axios.put(`/notification/${id}/read`, undefined, { params: { userId: user.userId } });
      setNotifications((v) => v.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n)));
    },
    [user],
  );
  const dismiss = useCallback(
    async (id) => {
      if (!user) return;
      await axios.delete(`/notification/${id}`, { params: { userId: user.userId } });
      setNotifications((v) => v.filter((n) => n.notificationId !== id));
    },
    [user],
  );
  const saveAlternate = useCallback(
    async (value) => {
      if (!user) throw new Error('Please sign in first.');
      await axios.post('/alternate', undefined, {
        params: {
          userId: user.userId,
          userRole: user.role,
          ...value,
          alternateType: user.role === 'RESIDENT' ? 'NEIGHBOUR' : 'BACKUP'
        }
      });
      await reload();
    },
    [user, reload],
  );
  const deleteAlternate = useCallback(
    async (id) => {
      if (!user) return;
      await axios.delete(`/alternate/${id}`, { params: { userId: user.userId } });
      setAlternates((v) => v.filter((a) => a.alternateId !== id));
      await reload();
    },
    [user, reload],
  );
  const saveOutOfStation = useCallback(
    async (value) => {
      if (!user) throw new Error('Please sign in first.');
      const created = [];
      try {
        for (const decision of value.decisions) {
          const period = await axios.post('/outofstation', undefined, {
            params: {
              userId: user.userId,
              userRole: user.role,
              subscriptionId: decision.subscriptionId,
              startDate: decision.serviceDate,
              endDate: decision.serviceDate,
              action: decision.action === 'SKIP' ? 'PAUSE' : decision.action,
              alternateId: decision.alternateId,
              lateTime: decision.lateTime,
            }
          });
          created.push(period.oosId);
        }
      } catch (error) {
        const rollback = await Promise.allSettled(created.map((id) => axios.delete(`/outofstation/${id}`, { params: { userId: user.userId } })));
        await reload();
        if (rollback.some((result) => result.status === 'rejected')) {
          throw new Error(`${error.message} Some periods were saved and could not be rolled back.`);
        }
        throw error;
      }
      await reload();
    },
    [user, reload],
  );
  const cancelOut = useCallback(
    async (id) => {
      if (!user) return;
      await axios.delete(`/outofstation/${id}`, { params: { userId: user.userId } });
      reloadOrder.current.outOfStation = reloadOrder.current.started;
      reloadOrder.current.lateVisits = reloadOrder.current.started;
      setLateVisits((visits) => visits.filter((visit) => visit.oosId !== id));
      setServicePauses((pauses) => pauses.filter((pause) => pause.oosId !== id));
      setOutOfStationDecisions((decisions) => decisions.filter((decision) => decision.oosId !== id));
      setOutOfStation((v) => v.filter((x) => x.oosId !== id));
    },
    [user],
  );

  const userId = user?.userId;
  const loadNearby = useCallback(async (radiusKm = 5) => {
    if (!userId) return [];
    const role = user.role === 'PROVIDER' ? 'PROVIDER' : 'RESIDENT';
    const rows = await axios.get('/alternate/nearby', {
      params: { userId, role, radiusMeters: Math.round(radiusKm * 1000) },
    });
    return rows.map((row) => ({
      ...row,
      name: row.userName,
      address: row.area,
      distanceKm: row.distanceMeters / 1000,
    }));
  }, [userId, user?.role]);
  const inviteAlternate = useCallback(
    async (inviteeId, radiusKm) => {
      if (!user) throw new Error('Please sign in first.');
      await axios.post('/alternate/invitations', {
        requesterId: user.userId,
        inviteeId,
        radiusKm
      });
      await reload();
    },
    [user, reload],
  );
  const respondToAlternateInvitation = useCallback(
    async (id, status) => {
      if (!user) return;
      try {
        await axios.put(`/alternate/invitations/${id}`, {
          userId: user.userId,
          status
        });
      } finally {
        await reload();
      }
    },
    [user, reload],
  );

  const cancelInvitation = useCallback(
    async (id) => {
      if (!user) throw new Error('Please sign in first.');
      try {
        await axios.put(`/alternate/invitations/${id}`, {
          userId: user.userId,
          status: 'CANCELLED'
        });
      } finally {
        await reload();
      }
    },
    [user, reload],
  );

  const respondToCoverage = useCallback(
    async (decisionIds, status) => {
      if (!user) throw new Error('Please sign in first.');
      try {
        for (const id of new Set(Array.isArray(decisionIds) ? decisionIds : [decisionIds])) {
          await axios.post('/outofstation/respond', undefined, {
            params: {
              oosId: id,
              alternateUserId: user.userId,
              action: status === 'ACCEPTED' ? 'ACCEPT' : 'DECLINE'
            }
          });
        }
      } finally {
        await reload();
      }
    },
    [user, reload],
  );

  const updateDelivery = useCallback(
    async (subscriptionId, status, visitDate, notes) => {
      await axios.post('/attendance/visit', undefined, {
        params: {
          subscriptionId,
          visitStatus: status,
          visitDate,
          notes,
          markedBy: user?.role
        }
      });
      await reload();
    },
    [reload, user?.role],
  );
  const beginTrip = useCallback(
    async (subscriptionId) => {
      await axios.post('/attendance/start-trip', undefined, { params: { subscriptionId } });
      await reload();
    },
    [reload],
  );
  const notifyNear = useCallback(
    async (subscriptionId, etaMinutes) => {
      const result = await axios.post('/attendance/proximity-alert', undefined, {
        params: { subscriptionId, etaMinutes: Math.round(etaMinutes) },
      });
      await reload();
      return Boolean(result?.notified);
    },
    [reload],
  );
  const saveNote = useCallback(
    async (subscriptionId, text, date) => {
      await axios.post('/attendance/instructions', { instructions: text }, {
        params: { subscriptionId, date: date ?? projectDateKey() },
      });
      await reload();
    },
    [reload],
  );

  const sendDayChange = useCallback(async (subscriptionId, date, adjustment) => {
    const { quantity, notes, isSkipped } = adjustment;
    await axios.post('/attendance/request-adjustment', undefined, {
      params: { subscriptionId, date, quantity, notes, isSkipped },
    });
    await reload();
  }, [reload]);

  const respondToDayChange = useCallback(async (changeId, accept) => {
    const change = serviceDayChanges.find((item) => item.changeId === changeId);
    if (!change) throw new Error('That delivery change is no longer pending.');
    await axios.post('/attendance/respond-adjustment', undefined, {
      params: { subscriptionId: change.subscriptionId, date: change.serviceDate, action: accept ? 'ACCEPT' : 'DECLINE' },
    });
    await reload();
  }, [serviceDayChanges, reload]);

  const respondToLateVisit = useCallback(async (id, accept) => {
    await axios.post(`/outofstation/late/${id}/respond`, { providerUserId: user.userId, accept });
    await reload();
  }, [user, reload]);

  const respondToExtraServiceRequest = useCallback(async (requestId, accept) => {
    if (!providerId) throw new Error('Visitor profile is still loading.');
    await axios.post(`/extra-service-requests/${requestId}/respond`, {
      providerId: Number(providerId),
      accept,
    });
    await reload();
  }, [providerId, reload]);

  const dismissCoverage = useCallback((groupKey) => {
    if (!user?.userId) return;
    const key = coverageDismissalKey(user.userId, groupKey);
    setDismissedCoverageKeys((keys) => new Set(keys).add(key));
    try {
      window.localStorage.setItem(key, '1');
    } catch {
    }
  }, [user?.userId]);

  const unreadCount = useMemo(() => notifications.filter((n) =>
    !Boolean(n.isRead) && n.title !== 'Extra Service Request',
  ).length, [notifications]);
  const coverageNotifications = useMemo(
    () => groupCoverageNotifications(coverageRequests, dismissedCoverageKeys, user?.userId),
    [coverageRequests, dismissedCoverageKeys, user?.userId],
  );
  const pendingCoverageCount = coverageNotifications.filter(({ request }) =>
    request.recipientId === Number(user?.userId) && request.status === 'PENDING',
  ).length;
  const community = {
    providerId,
    notifications,
    alternates,
    outOfStation,
    outOfStationDecisions,
    splitServices,
    respondToSplit: async (splitServiceId, accept) => {
      await axios.post(`/split-service/${splitServiceId}/respond`, { userId: Number(user.userId), accept });
      await reload();
    },
    servicePauses: [...servicePauses, ...lateVisits.filter((visit) => visit.status !== 'ACTIVE')
      .map((visit) => ({ ...visit, action: 'LATE' }))],
    subscriptions,
    deliveries,
    serviceDayChanges: [...serviceDayChanges, ...lateVisits.filter((visit) => visit.status === 'ACTIVE')
      .map((visit) => ({
        ...visit,
        changeId: visit.oosId,
        status: 'ACCEPTED',
        visitFrom: visit.lateVisitFrom,
        visitTo: visit.lateVisitTo,
        items: [],
      }))],
    lateVisitRequests: lateVisits.filter((visit) => visit.canRespond),
    respondToLateVisit,
    extraServiceRequests,
    sendDayChange,
    respondToDayChange,
    respondToExtraServiceRequest,
    alternateInvitations,
    pendingSentInvitations: alternateInvitations.filter((i) => i.requesterId === Number(user?.userId) && i.status === 'PENDING'),
    invitationStatuses: getInvitationStatuses(alternateInvitations, Number(user?.userId)),
    cancelInvitation,
    coverageNotifications,
    dismissCoverage,
    pendingCoverageCount,
    assignedCoverage: coverageRequests.filter((request) => request.recipientId === Number(user?.userId) && request.status === 'ACCEPTED'),
    deliveryRedirects: coverageRequests.filter((request) =>
      user?.role === 'PROVIDER' && Number(request.providerUserId) === Number(user.userId) &&
      String(request.senderRole).toUpperCase() === 'RESIDENT' && request.status === 'ACCEPTED'),
    providerReplacements: coverageRequests.filter((request) =>
      user?.role === 'RESIDENT' && Number(request.residentId) === Number(user.userId) &&
      String(request.senderRole).toUpperCase() === 'PROVIDER' && request.status === 'ACCEPTED'),
    respondToCoverage,
    loadNearby,
    unreadCount,
    reload,
    markRead,
    dismiss,
    saveAlternate,
    deleteAlternate,
    saveOutOfStation,
    cancelOut,
    inviteAlternate,
    respondToAlternateInvitation,
    updateDelivery,
    beginTrip,
    notifyNear,
    saveNote,
  };

  // Child props go to ResidentApp (src/app/resident/page.jsx) or VisitorApp (src/app/visitor/page.jsx) via Screen.
  return <Screen {...screenProps} sessionUser={user} community={community} profile={profile} onProfileChange={setProfile} />;
}
