'use client';

import { projectDateKey, projectTimeMs } from '../../../lib/projectClock';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  X,
  Navigation,
  Clock,
  MapPin,
  Route as RouteIcon,
  BellRing,
  Play,
  Square,
  LocateFixed,
  StickyNote,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ARRIVAL_ALERT_MINUTES, formatDistance, formatEta, haversineM, pointAlong } from '../../../lib/geo';

import axios from 'axios';
import { estimateRoute } from '../../../lib/geo';
import './NavigationView.css';

export const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="navigation-view-loading-map-panel">
      {/* Child props go to Loader2 (lucide-react). */}
      <Loader2 className="navigation-view-size-loader2" /> Loading map…
    </div>
  ),
});

const DEMO_TRIP_SECONDS = 45;
const DEMO_TICK_MS = 400;
const DEMO_MIN_TRIP_SECONDS = 20 * 60;
const DEMO_START_OFFSET = { lat: 0.045, lng: 0.055 };
const LIVE_REFRESH_MS = 20000;
const LIVE_REFRESH_M = 150;
const finishedDemoTrips = new Set();

// Parent props come from NavigationModal (NavigationView.jsx), VisitorMap (src/app/visitor/map/VisitorMap.jsx).
export const NavigationView = ({ target, onClose, onNear, onArrived, arrivedDone = false }) => {
  const loadRoute = useCallback(async (from, to) => {
    try {
      const {
        data
      } = await axios.get(`https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}`, {
        params: {
          overview: 'full',
          geometries: 'geojson'
        },
        timeout: 7000
      });
      const route = data?.routes?.[0];
      if (!route?.geometry?.coordinates?.length) throw new Error('No route');
      return {
        points: route.geometry.coordinates.map(([lng, lat]) => ({
          lat,
          lng
        })),
        distanceM: route.distance,
        durationS: route.duration,
        source: 'road'
      };
    } catch {
      return estimateRoute(from, to);
    }
  }, []);

  const note = target.note ? { text: target.note } : undefined;
  const nearInFlight = useRef(false);
  const [arrivedSending, setArrivedSending] = useState(false);
  const [arrivalSubmitted, setArrivalSubmitted] = useState(false);
  const arrivalConfirmed = arrivedDone || arrivalSubmitted;

  const [mode, setMode] = useState('demo');
  const [route, setRoute] = useState(null);
  const [routeLoading, setRouteLoading] = useState(true);
  const [visitorPos, setVisitorPos] = useState(null);
  const [remainingS, setRemainingS] = useState(null);
  const [remainingM, setRemainingM] = useState(null);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [gpsError, setGpsError] = useState(null);
  const [alertSentAt, setAlertSentAt] = useState(null);

  const dest = useMemo(
    () => ({ lat: target.destination.lat, lng: target.destination.lng }),
    [target.destination.lat, target.destination.lng],
  );
  const demoStart = useMemo(() => ({ lat: dest.lat + DEMO_START_OFFSET.lat, lng: dest.lng + DEMO_START_OFFSET.lng }), [dest]);
  const progressRef = useRef(0);
  const demoSecondsRef = useRef(DEMO_MIN_TRIP_SECONDS);
  const autoStarted = useRef(false);

  const doneKey = `sv_demo_trip_done_${target.subscriptionId}_${target.deliveryDate || projectDateKey()}`;
  const [finished, setFinished] = useState(() => {
    if (arrivedDone || finishedDemoTrips.has(doneKey)) return true;
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(doneKey) === '1';
    } catch {
      return false;
    }
  });
  const finishedRef = useRef(finished);

  const finishTrip = useCallback(() => {
    finishedRef.current = true;
    finishedDemoTrips.add(doneKey);
    progressRef.current = 1;
    setFinished(true);
    setRunning(false);
    setRouteLoading(false);
    setProgress(1);
    setVisitorPos(dest);
    setRemainingS(0);
    setRemainingM(0);
    try {
      window.localStorage.setItem(doneKey, '1');
    } catch {
    }
  }, [dest, doneKey]);

  useEffect(() => {
    if (arrivalConfirmed) finishTrip();
  }, [arrivalConfirmed, finishTrip]);

  useEffect(() => {
    if (mode !== 'demo') return;
    if (finishedRef.current) {
      setVisitorPos(dest);
      setRemainingS(0);
      setRemainingM(0);
      setRouteLoading(false);
      return;
    }

    let cancelled = false;
    setRouteLoading(true);
    loadRoute(demoStart, dest).then((r) => {
      if (cancelled) return;
      if (!finishedRef.current) {
        const fraction = progressRef.current;
        demoSecondsRef.current = Math.max(r.durationS, DEMO_MIN_TRIP_SECONDS);
        setRoute(r);
        setVisitorPos(fraction > 0 ? pointAlong(r.points, fraction) : demoStart);
        setRemainingS(demoSecondsRef.current * (1 - fraction));
        setRemainingM(r.distanceM * (1 - fraction));
      }
      setRouteLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, demoStart, dest, loadRoute]);

  useEffect(() => {
    if (mode !== 'demo' || !running || routeLoading || !route || finishedRef.current) return;
    const id = setInterval(() => {
      if (finishedRef.current) {
        clearInterval(id);
        return;
      }
      const next = Math.min(1, progressRef.current + DEMO_TICK_MS / 1000 / DEMO_TRIP_SECONDS);
      if (next >= 1) {
        clearInterval(id);
        finishTrip();
        return;
      }
      progressRef.current = next;
      setProgress(next);
      setVisitorPos(pointAlong(route.points, next));
      setRemainingS(demoSecondsRef.current * (1 - next));
      setRemainingM(route.distanceM * (1 - next));
    }, DEMO_TICK_MS);
    return () => clearInterval(id);
  }, [mode, running, routeLoading, route, finishTrip]);

  useEffect(() => {
    if (mode !== 'demo' || routeLoading || !route || autoStarted.current || finishedRef.current) return;
    autoStarted.current = true;
    setRunning(true);
  }, [mode, routeLoading, route]);

  const lastFetchRef = useRef(null);

  useEffect(() => {
    if (mode !== 'live' || finishedRef.current) return;
    setGpsError(null);
    setRoute(null);
    setRemainingS(null);
    setRemainingM(null);
    setVisitorPos(null);
    setAlertSentAt(null);
    lastFetchRef.current = null;

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('This browser does not support location access.');
      setRouteLoading(false);
      return;
    }

    setRouteLoading(true);
    let cancelled = false;
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (cancelled || finishedRef.current) return;
        const pos = { lat: position.coords.latitude, lng: position.coords.longitude };
        setVisitorPos(pos);

        const last = lastFetchRef.current;
        const due = !last || Date.now() - last.at > LIVE_REFRESH_MS || haversineM(last.pos, pos) > LIVE_REFRESH_M;
        if (!due) return;
        lastFetchRef.current = { at: Date.now(), pos };

        loadRoute(pos, dest).then((r) => {
          if (cancelled || finishedRef.current) return;
          setRoute(r);
          setRemainingS(r.durationS);
          setRemainingM(r.distanceM);
          setRouteLoading(false);
        });
      },
      (err) => {
        if (cancelled || finishedRef.current) return;
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Allow location access in your browser, or use the demo trip.'
            : 'Could not get your location. Try the demo trip instead.',
        );
        setRouteLoading(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    return () => {
      cancelled = true;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [mode, dest, finished, loadRoute]);

  const tracking = mode === 'live' ? visitorPos !== null : running || progress > 0;
  const etaMinutes = remainingS === null ? null : Math.ceil(remainingS / 60);

  useEffect(() => {
    if (finished || !tracking || etaMinutes === null || alertSentAt || nearInFlight.current) return;
    if (etaMinutes > ARRIVAL_ALERT_MINUTES) return;

    nearInFlight.current = true;
    const minutes = Math.max(1, etaMinutes);
    (onNear ? onNear(minutes) : Promise.resolve(false))
      .then((sentNow) => {
        setAlertSentAt(new Date(projectTimeMs()));
        if (sentNow) {
          toast.success(`${target.residentName} has been notified`, { description: `You are about ${minutes} min away.` });
        }
      })
      .catch((error) => {
        toast.error(error instanceof Error ? error.message : 'Resident ko notification nahi ja saki');
      })
      .finally(() => {
        nearInFlight.current = false;
      });
  }, [finished, tracking, etaMinutes, alertSentAt, onNear, target.residentName]);

  const startDemo = useCallback(() => {
    if (!route || finishedRef.current) return;
    setRunning(true);
  }, [route]);

  const canConfirmArrival = !arrivalConfirmed && !arrivedSending;

  const handleArrived = async () => {
    if (!onArrived || !canConfirmArrival) return;
    setArrivedSending(true);
    try {
      await onArrived();
      setArrivalSubmitted(true);
      toast.success(`${target.residentName} has been notified`, { description: 'Wait for the resident to tap OK.' });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Arrival send nahi hui');
    } finally {
      setArrivedSending(false);
    }
  };
  const willAlert = !alertSentAt && (etaMinutes === null || etaMinutes > ARRIVAL_ALERT_MINUTES);

  return (
    <div className="navigation-view-column">
      <div className="navigation-view-panel">
        {/* Child props go to LeafletMap (src/app/visitor/map/LeafletMap.jsx). */}
        <LeafletMap
          destination={target.destination}
          destinationLabel={target.destinationLabel}
          visitor={visitorPos}
          route={route ? route.points : null}
        />
        {routeLoading && (
          <div className="navigation-view-finding-the-best-route-panel">
            {/* Child props go to Loader2 (lucide-react). */}
            <Loader2 className="navigation-view-size-loader2-2" /> Finding the best route…
          </div>
        )}
        {route?.source === 'estimate' && !routeLoading && (
          <div className="navigation-view-panel-2">
            Road routing is unavailable right now, so distance and time are estimated in a straight line.
          </div>
        )}
      </div>

      <div className="navigation-view-column-2">
        <div className="navigation-view-row">
          <div className="navigation-view-panel-3">
            <p className="navigation-view-text">
              {/* Child props go to Navigation (lucide-react). */}
              <Navigation className="navigation-view-size-navigation" /> {target.toNeighbour ? 'Deliver to neighbour' : 'Navigate to'}
            </p>
            <h3 className="navigation-view-heading">{target.destinationLabel}</h3>
            <p className="navigation-view-text-2">
              {/* Child props go to MapPin (lucide-react). */}
              <MapPin className="navigation-view-size-mappin" />
              {target.destinationAddress}
            </p>
            <p className="navigation-view-text-3">
              {target.serviceLabel} · {target.residentName}
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="navigation-view-close-map-button"
              aria-label="Close map"
            >
              {/* Child props go to X (lucide-react). */}
              <X className="navigation-view-size-x" />
            </button>
          )}
        </div>

        <div className="navigation-view-panel-4">
          {!finished && (
            <div className="navigation-view-grid">
              <button
                onClick={() => {
                  if (!finishedRef.current) setMode('live');
                }}
                className={`navigation-view-my-live-gps-button ${
                  mode === 'live' ? 'navigation-view-my-live-gps-live' : 'navigation-view-my-live-gps-not-live'
                }`}
              >
                My live GPS
              </button>
            </div>
          )}

          <div className="navigation-view-grid-2">
            <div className="navigation-view-panel-5">
              <p className="navigation-view-arrives-in-text">
                {/* Child props go to Clock (lucide-react). */}
                <Clock className="navigation-view-size-navigation" /> Arrives in
              </p>
              <p className="navigation-view-text-4">
                {finished ? 'Here' : remainingS === null ? '—' : formatEta(remainingS)}
              </p>
            </div>
            <div className="navigation-view-panel-6">
              <p className="navigation-view-distance-text">
                {/* Child props go to Route (lucide-react). */}
                <RouteIcon className="navigation-view-size-navigation" /> Distance
              </p>
              <p className="navigation-view-text-5">
                {finished ? '0 m' : remainingM === null ? '—' : formatDistance(remainingM)}
              </p>
            </div>
          </div>

          {mode === 'demo' && (
            <div className="navigation-view-panel-7">
              {finished ? (
                <div className="navigation-view-destination-reached-trip-finished-panel">
                  {/* Child props go to CheckCircle2 (lucide-react). */}
                  <CheckCircle2 className="navigation-view-size-checkcircle2" /> Destination reached - trip finished
                </div>
              ) : running ? (
                <button
                  onClick={() => setRunning(false)}
                  className="navigation-view-pause-trip-button"
                >
                  {/* Child props go to Square (lucide-react). */}
                  <Square className="navigation-view-size-checkcircle2" /> Pause trip
                </button>
              ) : (
                <button
                  onClick={startDemo}
                  disabled={!route || routeLoading}
                  className="navigation-view-button"
                >
                  {/* Child props go to Play (lucide-react). */}
                  <Play className="navigation-view-size-checkcircle2" />
                  {progress > 0 ? 'Resume trip' : 'Start demo trip'}
                </button>
              )}
              <div className="navigation-view-panel-8">
                <div
                  className="navigation-view-panel-9"
                  style={{ width: `${Math.round((finished ? 1 : progress) * 100)}%` }}
                />
              </div>
              {!finished && (
                <p className="navigation-view-text-6">
                  Simulates the ride to this address in about {DEMO_TRIP_SECONDS} seconds.
                </p>
              )}
            </div>
          )}

          {mode === 'live' && !finished && (
            <div
              className={`navigation-view-row-2 ${
                gpsError ? 'navigation-view-panel-gpserror' : 'navigation-view-panel-not-gpserror'
              }`}
            >
              {gpsError ? (
                // Child props go to AlertTriangle (lucide-react).
                <AlertTriangle className="navigation-view-size-alerttriangle" />
              ) : (
                // Child props go to LocateFixed (lucide-react).
                <LocateFixed className="navigation-view-size-alerttriangle" />
              )}
              <span>
                {gpsError ??
                  (visitorPos
                    ? 'Tracking your real location. The route updates as you move.'
                    : 'Waiting for your location — allow access when your browser asks.')}
              </span>
            </div>
          )}

          <div
            className={`navigation-view-row-3 ${
              alertSentAt ? 'navigation-view-panel-alertsentat' : 'navigation-view-panel-not-alertsentat'
            }`}
          >
            <span
              className={`navigation-view-label ${
                alertSentAt ? 'navigation-view-label-alertsentat' : 'navigation-view-label-not-alertsentat'
              }`}
            >
              {alertSentAt ? /* Child props go to CheckCircle2 (lucide-react). */ <CheckCircle2 className="navigation-view-size-checkcircle2-2" /> : /* Child props go to BellRing (lucide-react). */ <BellRing className="navigation-view-size-checkcircle2-2" />}
            </span>
            <div>
              <p className={`navigation-view-text-7 ${alertSentAt ? 'navigation-view-text-alertsentat' : 'navigation-view-text-not-alertsentat'}`}>
                {alertSentAt ? 'Resident notified' : `Resident alert at ${ARRIVAL_ALERT_MINUTES} min`}
              </p>
              <p className={`navigation-view-text-8 ${alertSentAt ? 'navigation-view-text-alertsentat-2' : 'navigation-view-text-not-alertsentat-2'}`}>
                {alertSentAt
                  ? `${target.residentName} was told you are about ${etaMinutes !== null ? Math.max(1, etaMinutes) : ARRIVAL_ALERT_MINUTES} min away.`
                  : willAlert && tracking
                    ? `${target.residentName} will be notified automatically once you are ${ARRIVAL_ALERT_MINUTES} minutes away.`
                    : `${target.residentName} is notified automatically once you are ${ARRIVAL_ALERT_MINUTES} minutes away.`}
              </p>
            </div>
          </div>

          {onArrived && (
            <button
              onClick={handleArrived}
              disabled={!canConfirmArrival}
              className="navigation-view-button-2"
            >
              {arrivedSending ? /* Child props go to Loader2 (lucide-react). */ <Loader2 className="navigation-view-size-loader2-3" /> : /* Child props go to CheckCircle2 (lucide-react). */ <CheckCircle2 className="navigation-view-size-checkcircle2" />}
              {arrivalConfirmed ? 'Arrived - waiting for resident OK' : 'I am Arrived'}
            </button>
          )}

          {note && (
            <div className="navigation-view-panel-10">
              <p className="navigation-view-note-from-text">
                {/* Child props go to StickyNote (lucide-react). */}
                <StickyNote className="navigation-view-size-navigation" /> Note from {target.residentName}
              </p>
              <p className="navigation-view-text-9">{note.text}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const NavigationModal = ({ target, onClose }) => (
  <div className="navigation-view-row-4">
    <div className="navigation-view-panel-11">
      {/* Child props go to NavigationView (NavigationView.jsx). */}
      <NavigationView target={target} onClose={onClose} />
    </div>
  </div>
);

