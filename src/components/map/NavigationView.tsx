'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  X, Navigation, Clock, MapPin, Route as RouteIcon, BellRing, Play, Square,
  LocateFixed, StickyNote, CheckCircle2, AlertTriangle, Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ARRIVAL_ALERT_MINUTES, fetchRoute, formatDistance, formatEta, haversineM, pointAlong,
} from './geo';
import type { LatLng, RouteInfo } from './geo';

// Leaflet needs `window`, so the map is only loaded in the browser.
const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-sm text-slate-400">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading map…
    </div>
  ),
});

export interface NavigationTarget {
  jobId: string;
  subscriptionId: string;
  residentId: string;
  residentName: string;
  serviceLabel: string;
  visitorName: string;
  destination: LatLng;
  /** Short name shown on the pin, e.g. a resident name or alternate contact name. */
  destinationLabel: string;
  destinationAddress: string;
  /** True when the delivery was redirected to a neighbour (resident out of station). */
  toNeighbour: boolean;
  /** Instruction written by the resident (read-only for the visitor), loaded from the backend. */
  note?: string | null;
}

type Mode = 'demo' | 'live';

/** A demo trip always takes this long on screen, however long the real route is. */
const DEMO_TRIP_SECONDS = 45;
const DEMO_TICK_MS = 400;
/** The demo trip pretends to be at least this long, so the "10 minutes away" alert always happens during the demo. */
const DEMO_MIN_TRIP_SECONDS = 20 * 60;
/** Demo trips start this far from the destination (about 7 km as the crow flies). */
const DEMO_START_OFFSET: LatLng = { lat: 0.045, lng: 0.055 };
/** Live GPS: refresh the route at most this often / after moving this far. */
const LIVE_REFRESH_MS = 20000;
const LIVE_REFRESH_M = 150;

interface NavigationViewProps {
  target: NavigationTarget;
  /** Shows a close button (used when the view is inside a modal). */
  onClose?: () => void;
  /** Called once the visitor is <= 10 minutes away. Must tell the BACKEND; resolves true when the resident was notified now. */
  onNear?: (etaMinutes: number) => Promise<boolean>;
  /** "I am Arrived" - tells the backend, which notifies the resident. */
  onArrived?: () => Promise<void>;
  /** The delivery is already ARRIVED / COMPLETED in the database. */
  arrivedDone?: boolean;
}

export const NavigationView: React.FC<NavigationViewProps> = ({ target, onClose, onNear, onArrived, arrivedDone = false }) => {
  const note = target.note ? { text: target.note } : undefined;
  const nearInFlight = useRef(false);
  const [arrivedSending, setArrivedSending] = useState(false);

  const [mode, setMode] = useState<Mode>('demo');
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [routeLoading, setRouteLoading] = useState(true);
  const [visitorPos, setVisitorPos] = useState<LatLng | null>(null);
  const [remainingS, setRemainingS] = useState<number | null>(null);
  const [remainingM, setRemainingM] = useState<number | null>(null);

  const [running, setRunning] = useState(false); // demo trip in progress
  const [progress, setProgress] = useState(0); // demo trip, 0..1
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [alertSentAt, setAlertSentAt] = useState<Date | null>(null);

  // `target` is usually rebuilt on every parent render, so depend on the
  // numbers, not on object identity, or the effects below would loop.
  const dest = useMemo<LatLng>(
    () => ({ lat: target.destination.lat, lng: target.destination.lng }),
    [target.destination.lat, target.destination.lng]
  );
  const demoStart = useMemo<LatLng>(
    () => ({ lat: dest.lat + DEMO_START_OFFSET.lat, lng: dest.lng + DEMO_START_OFFSET.lng }),
    [dest]
  );
  const progressRef = useRef(0);
  const demoSecondsRef = useRef(DEMO_MIN_TRIP_SECONDS);
  const autoStarted = useRef(false);

  // Once the demo trip has reached the destination it is FINISHED for good: it never runs again,
  // not after a tab switch, not after the 4-second refresh, not after reopening the map today.
  const doneKey = `sv_demo_trip_done_${target.subscriptionId}_${new Date().toISOString().slice(0, 10)}`;
  const [finished, setFinished] = useState<boolean>(() => {
    if (arrivedDone) return true;
    try { return typeof window !== 'undefined' && window.localStorage.getItem(doneKey) === '1'; } catch { return false; }
  });
  const finishedRef = useRef(finished);
  finishedRef.current = finished;

  const finishTrip = useCallback(() => {
    finishedRef.current = true;
    progressRef.current = 1;
    setFinished(true);
    setRunning(false);
    setProgress(1);
    setVisitorPos(dest);
    setRemainingS(0);
    setRemainingM(0);
    try { window.localStorage.setItem(doneKey, '1'); } catch { /* ignore */ }
  }, [dest, doneKey]);

  // the visitor pressed "I am Arrived" (or the database says ARRIVED) -> stop the trip right now
  useEffect(() => {
    if (arrivedDone && mode === 'demo' && !finishedRef.current) finishTrip();
  }, [arrivedDone, mode, finishTrip]);

  /* ----------------------------- demo mode ------------------------------ */

  // Load the demo route once (start point -> destination).
  useEffect(() => {
    if (mode !== 'demo') return;
    let cancelled = false;
    setRouteLoading(true);
    setRunning(false);
    progressRef.current = 0;
    setProgress(0);
    setAlertSentAt(null);
    fetchRoute(demoStart, dest).then(r => {
      if (cancelled) return;
      demoSecondsRef.current = Math.max(r.durationS, DEMO_MIN_TRIP_SECONDS);
      setRoute(r);
      if (finishedRef.current) {
        // trip already finished earlier: stay at the destination
        progressRef.current = 1;
        setProgress(1);
        setVisitorPos(dest);
        setRemainingS(0);
        setRemainingM(0);
      } else {
        setVisitorPos(demoStart);
        setRemainingS(demoSecondsRef.current);
        setRemainingM(r.distanceM);
      }
      setRouteLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, demoStart, dest]);

  // Move the visitor along the route while the demo trip is running.
  useEffect(() => {
    if (mode !== 'demo' || !running || !route || finishedRef.current) return;
    const id = setInterval(() => {
      const next = Math.min(1, progressRef.current + DEMO_TICK_MS / 1000 / DEMO_TRIP_SECONDS);
      progressRef.current = next;
      setProgress(next);
      setVisitorPos(pointAlong(route.points, next));
      setRemainingS(demoSecondsRef.current * (1 - next));
      setRemainingM(route.distanceM * (1 - next));
      if (next >= 1) finishTrip();
    }, DEMO_TICK_MS);
    return () => clearInterval(id);
  }, [mode, running, route, finishTrip]);

  // The demo trip starts automatically as soon as the route is ready (after the Navigate button).
  useEffect(() => {
    if (mode !== 'demo' || routeLoading || !route || autoStarted.current || finishedRef.current) return;
    autoStarted.current = true;
    setRunning(true);
  }, [mode, routeLoading, route]);

  /* ------------------------------ live GPS ------------------------------ */

  const lastFetchRef = useRef<{ at: number; pos: LatLng } | null>(null);

  useEffect(() => {
    if (mode !== 'live') return;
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
    const watchId = navigator.geolocation.watchPosition(
      position => {
        const pos = { lat: position.coords.latitude, lng: position.coords.longitude };
        setVisitorPos(pos);

        const last = lastFetchRef.current;
        const due =
          !last || Date.now() - last.at > LIVE_REFRESH_MS || haversineM(last.pos, pos) > LIVE_REFRESH_M;
        if (!due) return;
        lastFetchRef.current = { at: Date.now(), pos };

        fetchRoute(pos, dest).then(r => {
          setRoute(r);
          setRemainingS(r.durationS);
          setRemainingM(r.distanceM);
          setRouteLoading(false);
        });
      },
      err => {
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Allow location access in your browser, or use the demo trip.'
            : 'Could not get your location. Try the demo trip instead.'
        );
        setRouteLoading(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [mode, dest]);

  /* ----------------------- the "10 minutes away" alert ------------------- */

  const tracking = mode === 'live' ? visitorPos !== null : running || progress > 0;
  const etaMinutes = remainingS === null ? null : Math.ceil(remainingS / 60);

  useEffect(() => {
    if (finished || !tracking || etaMinutes === null || alertSentAt || nearInFlight.current) return;
    if (etaMinutes > ARRIVAL_ALERT_MINUTES) return;

    nearInFlight.current = true;
    const minutes = Math.max(1, etaMinutes);
    (onNear ? onNear(minutes) : Promise.resolve(false))
      .then(sentNow => {
        setAlertSentAt(new Date());
        if (sentNow) {
          toast.success(`${target.residentName} has been notified`, { description: `You are about ${minutes} min away.` });
        }
      })
      .catch(error => {
        // not saved on the server - try again on the next GPS update
        toast.error(error instanceof Error ? error.message : 'Resident ko notification nahi ja saki');
      })
      .finally(() => { nearInFlight.current = false; });
  }, [finished, tracking, etaMinutes, alertSentAt, onNear, target.residentName]);

  /* ------------------------------ handlers ------------------------------- */

  const startDemo = useCallback(() => {
    if (!route || finishedRef.current) return; // a finished trip never starts again
    setRunning(true);
  }, [route]);

  const arrived = mode === 'demo' && (finished || progress >= 1);

  const handleArrived = async () => {
    if (!onArrived || arrivedSending) return;
    setArrivedSending(true);
    try {
      await onArrived();
      toast.success(`${target.residentName} has been notified`, { description: 'Wait for the resident to tap OK.' });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Arrival send nahi hui');
    } finally { setArrivedSending(false); }
  };
  const willAlert = !alertSentAt && (etaMinutes === null || etaMinutes > ARRIVAL_ALERT_MINUTES);

  /* -------------------------------- render ------------------------------- */

  return (
    <div className="flex h-full min-h-[520px] w-full flex-col overflow-hidden lg:flex-row">
      {/* map */}
      <div className="relative min-h-[320px] flex-1 bg-slate-100">
        <LeafletMap
          destination={target.destination}
          destinationLabel={target.destinationLabel}
          visitor={visitorPos}
          route={route ? route.points : null}
        />
        {routeLoading && (
          <div className="pointer-events-none absolute left-4 top-4 z-[500] flex items-center gap-2 rounded-xl bg-white/95 px-3 py-2 text-xs font-semibold text-slate-600 shadow-lg">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Finding the best route…
          </div>
        )}
        {route?.source === 'estimate' && !routeLoading && (
          <div className="absolute bottom-4 left-4 z-[500] max-w-xs rounded-xl bg-amber-50/95 px-3 py-2 text-[11px] font-medium text-amber-800 shadow-lg">
            Road routing is unavailable right now, so distance and time are estimated in a straight line.
          </div>
        )}
      </div>

      {/* side panel */}
      <div className="flex w-full flex-shrink-0 flex-col overflow-y-auto border-t border-slate-200 bg-white lg:w-[360px] lg:border-l lg:border-t-0">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-blue-600">
              <Navigation className="h-3.5 w-3.5" /> {target.toNeighbour ? 'Deliver to neighbour' : 'Navigate to'}
            </p>
            <h3 className="mt-1 truncate text-lg font-bold text-slate-900">{target.destinationLabel}</h3>
            <p className="mt-0.5 flex items-start gap-1.5 text-xs text-slate-500">
              <MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              {target.destinationAddress}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {target.serviceLabel} · {target.residentName}
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200"
              aria-label="Close map"
            >
              <X className="h-4 w-4 text-slate-600" />
            </button>
          )}
        </div>

        <div className="space-y-4 p-5">
          {/* mode switch */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {(['live'] as Mode[]).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                  mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {m === 'demo' ? 'Demo trip' : 'My live GPS'}
              </button>
            ))}
          </div>

          {/* distance + eta */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-blue-50 p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600">
                <Clock className="h-3.5 w-3.5" /> Arrives in
              </p>
              <p className="mt-1 text-2xl font-extrabold text-blue-900">
                {arrived ? 'Here' : remainingS === null ? '—' : formatEta(remainingS)}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                <RouteIcon className="h-3.5 w-3.5" /> Distance
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {arrived ? '0 m' : remainingM === null ? '—' : formatDistance(remainingM)}
              </p>
            </div>
          </div>

          {/* demo controls */}
          {mode === 'demo' && (
            <div className="space-y-2">
              {arrived ? (
                <div className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 py-3 text-sm font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> Destination reached - trip finished
                </div>
              ) : running ? (
                <button
                  onClick={() => setRunning(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Square className="h-4 w-4" /> Pause trip
                </button>
              ) : (
                <button
                  onClick={startDemo}
                  disabled={!route || routeLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  {progress > 0 ? 'Resume trip' : 'Start demo trip'}
                </button>
              )}
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${Math.round((arrived ? 1 : progress) * 100)}%` }} />
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">
                {arrived
                  ? 'The demo trip stops once the destination is reached and does not run again.'
                  : `Simulates the ride to this address in about ${DEMO_TRIP_SECONDS} seconds, so you can see the alert fire without leaving your desk.`}
              </p>
            </div>
          )}

          {/* live gps hint / error */}
          {mode === 'live' && (
            <div
              className={`flex items-start gap-2 rounded-xl p-3 text-xs ${
                gpsError ? 'bg-red-50 text-red-700' : 'bg-slate-50 text-slate-600'
              }`}
            >
              {gpsError ? <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" /> : <LocateFixed className="mt-0.5 h-4 w-4 flex-shrink-0" />}
              <span>
                {gpsError ??
                  (visitorPos
                    ? 'Tracking your real location. The route updates as you move.'
                    : 'Waiting for your location — allow access when your browser asks.')}
              </span>
            </div>
          )}

          {/* alert status */}
          <div
            className={`flex items-start gap-3 rounded-2xl border p-4 ${
              alertSentAt ? 'border-green-200 bg-green-50' : 'border-slate-200 bg-white'
            }`}
          >
            <span
              className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl ${
                alertSentAt ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {alertSentAt ? <CheckCircle2 className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}
            </span>
            <div>
              <p className={`text-sm font-bold ${alertSentAt ? 'text-green-800' : 'text-slate-800'}`}>
                {alertSentAt ? 'Resident notified' : `Resident alert at ${ARRIVAL_ALERT_MINUTES} min`}
              </p>
              <p className={`mt-0.5 text-xs ${alertSentAt ? 'text-green-700' : 'text-slate-500'}`}>
                {alertSentAt
                  ? `${target.residentName} was told you are about ${etaMinutes !== null ? Math.max(1, etaMinutes) : ARRIVAL_ALERT_MINUTES} min away.`
                  : willAlert && tracking
                    ? `${target.residentName} will be notified automatically once you are ${ARRIVAL_ALERT_MINUTES} minutes away.`
                    : `${target.residentName} is notified automatically once you are ${ARRIVAL_ALERT_MINUTES} minutes away.`}
              </p>
            </div>
          </div>

          {/* I am arrived -> backend -> resident gets a notification and taps OK */}
          {onArrived && (
            <button
              onClick={handleArrived}
              disabled={arrivedDone || arrivedSending}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 py-3 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-60"
            >
              {arrivedSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {arrivedDone ? 'Arrived - waiting for resident OK' : 'I am Arrived'}
            </button>
          )}

          {/* resident's note — read only */}
          {note && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                <StickyNote className="h-3.5 w-3.5" /> Note from {target.residentName}
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-sm text-amber-900">{note.text}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/** The map inside a large centred dialog (used by the Navigate buttons). */
export const NavigationModal: React.FC<{ target: NavigationTarget; onClose: () => void }> = ({ target, onClose }) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px] sm:p-8">
    <div className="h-[88vh] w-full max-w-6xl overflow-hidden rounded-3xl bg-white shadow-2xl">
      <NavigationView target={target} onClose={onClose} />
    </div>
  </div>
);