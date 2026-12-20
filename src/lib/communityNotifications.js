import { parseProjectTimestamp } from './projectClock';

export const coverageDismissalKey = (userId, groupKey) => `sv_dismissed_coverage_${userId}_${groupKey}`;

export function groupCoverageNotifications(coverageRequests, dismissedCoverageKeys, rawUserId) {
  const userId = Number(rawUserId);
  const groups = new Map();
  for (const request of coverageRequests) {
    if (request.senderId !== userId && request.recipientId !== userId) continue;
    const key = request.oosId == null
      ? String(request.decisionId)
      : [request.oosId, request.recipientId, String(request.serviceDate).slice(0, 10), request.status].join(':');
    if (!groups.has(key)) groups.set(key, { key, request, services: [] });
    groups.get(key).services.push(request);
  }
  return Array.from(groups.values())
    .filter(({ key, request }) => {
      if (request.status !== 'CANCELLED') return true;
      const dismissalKey = coverageDismissalKey(rawUserId, key);
      if (dismissedCoverageKeys.has(dismissalKey)) return false;
      try {
        return window.localStorage.getItem(dismissalKey) !== '1';
      } catch {
        return true;
      }
    })
    .map((group) => ({
      ...group,
      services: group.services.sort((a, b) => a.decisionId - b.decisionId),
    }));
}

export function getInvitationStatuses(invitations, userId) {
  const statuses = new Map();
  for (const invitation of invitations) {
    const otherId = invitation.requesterId === userId ? invitation.inviteeId : invitation.requesterId;
    const previousStatus = statuses.get(otherId);

    if (!previousStatus || invitation.status === 'ACCEPTED') {
      statuses.set(otherId, invitation.status);
      continue;
    }
    if (invitation.status === 'PENDING' && previousStatus !== 'ACCEPTED') {
      statuses.set(otherId, invitation.status);
    }
  }
  return statuses;
}

export const notificationId = (id) => Number(String(id).replace(/\D/g, '')) || 0;

export function notificationEntries(databaseNotifications, alternateRequests, coverageNotifications, sentInvitations, extraEntries) {
  return [
    ...databaseNotifications.map((n) => ({
      kind: 'db',
      key: `db-${n.notificationId}`,
      time: parseProjectTimestamp(n.createdAt),
      id: Number(n.notificationId),
      data: n,
    })),
    ...extraEntries,
    ...alternateRequests.map((a) => ({ kind: 'alt', key: `alt-${a.id}`, time: parseProjectTimestamp(a.createdAt), id: notificationId(a.id), data: a })),
    ...coverageNotifications.map((group) => ({
      kind: 'coverage',
      key: `coverage-${group.key}`,
      time: parseProjectTimestamp(group.request.respondedAt || group.request.createdAt),
      id: group.request.decisionId,
      data: group,
    })),
    ...sentInvitations.map((invitation) => ({
      kind: 'sent-invitation',
      key: `sent-invitation-${invitation.invitationId}`,
      time: parseProjectTimestamp(invitation.respondedAt || invitation.createdAt),
      id: invitation.invitationId,
      data: invitation,
    })),
  ];
}
