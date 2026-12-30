import { parseProjectTimestamp } from '../../../../lib/projectClock';
import { useEffect, useMemo, useRef, useState } from 'react';
import { time12 } from '../../../../lib/deliveryTime';
import { BellRing, CalendarDays, Clock, MapPin, Navigation, Package, Phone } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SentInvitationCard,
  CoverageRequestCard,
  AlternateRequestCard,
  DatabaseNotificationCard,
  NotificationCardHeader,
  NotificationLayout,
  notificationAcceptClass,
  notificationCardClass,
  notificationDeclineClass,
  notificationMotion,
  useReadNotifications,
} from '@/global/components';
import { ServiceDayResponse } from '../ServiceDayResponse/ServiceDayResponse';
import { notificationEntries, notificationId } from '../../../../lib/communityNotifications';
import './VisitorNotifications.css';
import axios from '@/lib/axios';
import { createTileLayer, PAKISTAN_MAP_OPTIONS, pinIcon } from '@/lib/leafletSetup';
import { formatDistance, haversineM } from '@/lib/geo';
import 'leaflet/dist/leaflet.css';

const toTime = parseProjectTimestamp;

export const VisitorNotifications = ({
  onBack,
  totalRequests,
  pendingRequests,
  alternateRequests,
  myLocation,
  sentInvitations,
  coverageNotifications = [],
  coverageUserId,
  onCoverageAction,
  onDismissCoverage,
  onCancelInvitation,
  onAcceptAlternate,
  onRejectAlternate,
  onAccept,
  onReject,
  databaseNotifications = [],
  serviceDayChanges = [],
  onReplyToDayChange,
  onMarkDatabaseRead,
  onDismissDatabaseNotification,
}) => {
  const [openRequestId, setOpenRequestId] = useState(null);
  const seenRequestIds = useRef(new Set());
  useReadNotifications(databaseNotifications, onMarkDatabaseRead);

  useEffect(() => {
    const newRequests = pendingRequests.filter((request) => !seenRequestIds.current.has(request.id));
    if (newRequests.length) setOpenRequestId(newRequests[0].id);
    pendingRequests.forEach((request) => seenRequestIds.current.add(request.id));
  }, [pendingRequests]);

  const entries = useMemo(function buildNotificationList() {
    const adjustments = serviceDayChanges.map((change) => ({
      kind: 'adjustment',
      key: `adjustment-${change.changeId}`,
      time: toTime(change.createdAt),
      id: change.changeId,
      data: change,
    }));
    const list = [
      ...notificationEntries(
        databaseNotifications.filter((item) => item.title !== 'Service Adjustment Request'),
        alternateRequests, coverageNotifications, sentInvitations, adjustments,
      ),
      ...pendingRequests.map((r) => ({ kind: 'req', key: `req-${r.id}`, time: toTime(r.timestamp), id: notificationId(r.id), data: r })),
    ];
    return list.sort((a, b) => b.time - a.time || b.id - a.id);
  }, [databaseNotifications, alternateRequests, coverageNotifications, sentInvitations, pendingRequests, serviceDayChanges]);

  return (
    <NotificationLayout onBack={onBack} count={totalRequests}>
        <AnimatePresence initial={false}>
          {entries.map((entry) => {
            if (entry.kind === 'adjustment') {
              return (
                <motion.article key={entry.key} {...notificationMotion} className={notificationCardClass}>
                  <p className="visitor-notifications-adjustment-request-text">{entry.data.serviceName} adjustment request</p>
                  <p className="visitor-notifications-text">{entry.data.serviceDate}</p>
                  <ServiceDayResponse change={entry.data} onReply={onReplyToDayChange} />
                </motion.article>
              );
            }

            if (entry.kind === 'db') {
              return <DatabaseNotificationCard key={entry.key} {...notificationMotion} notification={entry.data}
                time={entry.time} onDismiss={onDismissDatabaseNotification} />;
            }

            if (entry.kind === 'coverage') {
              return (
                <motion.div key={entry.key} {...notificationMotion}>
                  <CoverageRequestCard
                    request={entry.data.request}
                    services={entry.data.services}
                    userId={coverageUserId}
                    onAction={onCoverageAction}
                    onDismiss={onDismissCoverage && (() => onDismissCoverage(entry.data.key))}
                    notificationTime={entry.time}
                  />
                </motion.div>
              );
            }

            if (entry.kind === 'sent-invitation') {
              return <SentInvitationCard key={entry.key} invitation={entry.data} label="Coworker" onCancel={onCancelInvitation} />;
            }

            if (entry.kind === 'alt') {
              return (
                <AlternateRequestCard
                  key={entry.key}
                  {...notificationMotion}
                  request={entry.data}
                  label="Coworker"
                  time={entry.time}
                  myLocation={myLocation}
                  onAccept={onAcceptAlternate}
                  onReject={onRejectAlternate}
                />
              );
            }

            const req = entry.data;
            const residentPoint = validPoint(req.residentLatitude, req.residentLongitude);
            const providerPoint = validPoint(req.providerLatitude, req.providerLongitude);
            const distance = residentPoint && providerPoint ? formatDistance(haversineM(providerPoint, residentPoint)) : 'Distance unavailable';
            const isOpen = openRequestId === req.id;
            return (
              <motion.article key={entry.key} {...notificationMotion} className={`${notificationCardClass} visitor-notifications-card`}>
                <NotificationCardHeader icon={BellRing} label="Service Request" time={entry.time} />
                <h2 className="visitor-notifications-heading">{req.serviceLabel}</h2>
                <p className="visitor-notifications-from-text">From: {req.residentName}</p>
                <div className="visitor-notifications-panel">
                  {req.residentAddress && (
                    <p className="visitor-notifications-text-2">
                      <MapPin aria-hidden="true" className="visitor-notifications-size-mappin" />
                      {req.residentAddress}
                    </p>
                  )}
                  {req.startDate && (
                    <p className="visitor-notifications-text-2">
                      <CalendarDays aria-hidden="true" className="visitor-notifications-size-calendardays" />
                      Starts {new Date(req.startDate).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  )}
                  {req.scheduleGroups.slice(0, 2).map((group, index) => (
                    <div key={index} className="visitor-notifications-text-2">
                      <Clock aria-hidden="true" className="visitor-notifications-size-clock" />
                      <p>
                        {time12(group.from)} &ndash; {time12(group.to)}
                        {group.days.length > 0 && <span> &middot; {group.days.join(', ')}</span>}
                        {group.details && <span> &middot; {group.details}</span>}
                      </p>
                    </div>
                  ))}
                  {req.scheduleGroups.length > 2 && (
                    <p className="visitor-notifications-more-groups-text">+ {req.scheduleGroups.length - 2} more groups</p>
                  )}
                </div>
                <button type="button" className="visitor-request-details-toggle" onClick={() => setOpenRequestId(isOpen ? null : req.id)}>
                  {isOpen ? 'Hide details and map' : 'View details and map'}
                </button>
                {isOpen && <div className="visitor-request-details">
                  <div className="visitor-request-detail-grid">
                    <p><MapPin aria-hidden="true" /> {req.residentAddress || 'Address not available'}</p>
                    <p><Navigation aria-hidden="true" /> {distance} from your saved address</p>
                    {req.residentContact && <p><Phone aria-hidden="true" /> {req.residentContact}</p>}
                    {req.requestType === 'ONE_TIME' && <p><Package aria-hidden="true" /> {req.notes || 'Service items not listed'} · Cash due Rs. {Number(req.totalAmount || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}</p>}
                    {req.requestType !== 'ONE_TIME' && <p><Package aria-hidden="true" /> {req.billingCycle} plan · {req.notes || req.scheduleGroups.map((group) => group.details).filter(Boolean).join(', ')}</p>}
                  </div>
                  {residentPoint && <RequestDetailMap resident={residentPoint} provider={providerPoint} name={req.residentName} />}
                  {!residentPoint && <p className="visitor-request-map-unavailable">Resident map coordinates are not available for this request.</p>}
                  <div className="visitor-notifications-grid">
                    <button type="button" onClick={() => onReject(req.id)} className={notificationDeclineClass}>Decline</button>
                    <button type="button" onClick={() => onAccept(req.id)} className={notificationAcceptClass}>Accept</button>
                  </div>
                </div>}
              </motion.article>
            );
          })}
        </AnimatePresence>

        {entries.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="visitor-notifications-column"
          >
            <div className="visitor-notifications-row">
              <BellRing className="visitor-notifications-size-bellring" />
            </div>
            <p className="visitor-notifications-no-notifications-text">No notifications</p>
            <p className="visitor-notifications-text-3">New service and coworker requests will appear here.</p>
          </motion.div>
        )}
    </NotificationLayout>
  );
};

function validPoint(lat, lng) {
  const point = { lat: Number(lat), lng: Number(lng) };
  return Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180 && (point.lat !== 0 || point.lng !== 0) ? point : null;
}

function RequestDetailMap({ resident, provider, name }) {
  const element = useRef(null);
  useEffect(() => {
    if (!element.current) return undefined;
    let cancelled = false;
    let map;
    const controller = new AbortController();
    async function open() {
      const leafletModule = await import('leaflet');
      if (cancelled || !element.current) return;
      const L = leafletModule.default;
      map = L.map(element.current, PAKISTAN_MAP_OPTIONS).setView([resident.lat, resident.lng], 14);
      createTileLayer(L, async (url) => (await axios.get(url, { responseType: 'blob' })).data).addTo(map);
      const destination = L.marker([resident.lat, resident.lng], { icon: pinIcon(L, '#00a990') }).addTo(map).bindTooltip(`${name} · Delivery location`);
      if (provider) {
        const origin = L.marker([provider.lat, provider.lng], { icon: pinIcon(L, '#5b21b6'), zIndexOffset: 500 }).addTo(map).bindTooltip('Your saved location');
        const route = L.polyline([[provider.lat, provider.lng], [resident.lat, resident.lng]], { color: '#5b21b6', weight: 5, opacity: 0.75, dashArray: '8 6' }).addTo(map);
        map.fitBounds(route.getBounds(), { padding: [32, 32] });
        const url = `https://router.project-osrm.org/route/v1/driving/${provider.lng},${provider.lat};${resident.lng},${resident.lat}?overview=full&geometries=geojson`;
        fetch(url, { signal: controller.signal }).then((response) => {
          if (!response.ok) throw new Error('Road route unavailable');
          return response.json();
        }).then((data) => {
          const coordinates = data.routes?.[0]?.geometry?.coordinates;
          if (!cancelled && coordinates?.length) route.setLatLngs(coordinates.map(([lng, lat]) => [lat, lng])).setStyle({ dashArray: null, opacity: 0.9 });
        }).catch(() => {});
        void origin;
      } else {
        map.setView(destination.getLatLng(), 14);
      }
      L.control.scale({ imperial: false }).addTo(map);
      window.setTimeout(() => { if (!cancelled && map) map.invalidateSize(); }, 120);
    }
    void open();
    return () => { cancelled = true; controller.abort(); if (map) map.remove(); };
  }, [resident.lat, resident.lng, provider?.lat, provider?.lng, name]);
  return <div className="visitor-request-map" ref={element} aria-label="Resident delivery location and route" />;
}
