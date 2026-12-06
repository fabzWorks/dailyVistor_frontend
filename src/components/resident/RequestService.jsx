import React, { useState } from 'react';
import { ArrowLeft, MapPin, Calendar, Clock, CheckCircle2, Plus, Minus, X, Package, Banknote, CalendarDays } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Card, Button, Initials } from '@/components/ui/common';

import { useAppState } from '@/context/AppState';
import { findProvider, createServiceRequest } from '@/services/residentService';

import { toast } from 'sonner';

// ─── Data ─────────────────────────────────────────────────────────────────────
const SERVICE_OPTIONS = [
  { id: 'milkman', label: 'Milkman', icon: '🥛' },
  { id: 'newspaper', label: 'Newspaper', icon: '📰' },
  { id: 'garbage', label: 'Garbage Collector', icon: '🗑️' },
];

// `db` = the exact product name stored in the database (Product table) - this is what the search matches on.
const MILK_PRODUCTS = [
  { id: 'cow', label: 'Cow Milk', db: 'Cow Milk', icon: '🐄', unit: 'L', step: 0.5, def: 1 },
  { id: 'goat', label: 'Goat Milk', db: 'Goat Milk', icon: '🐐', unit: 'L', step: 0.5, def: 0.5 },
  { id: 'camel', label: 'Camel Milk', db: 'Camel Milk', icon: '🐪', unit: 'L', step: 0.5, def: 0.5 },
  { id: 'cheese', label: 'Cheese', db: 'Cheese', icon: '🧀', unit: 'kg', step: 0.25, def: 0.25 },
  { id: 'ghee', label: 'Ghee', db: 'Butter / Ghee', icon: '🧈', unit: 'kg', step: 0.25, def: 0.25 },
];

const NEWSPAPERS = [
  { id: 'dawn', label: 'Dawn', db: 'Dawn', lang: 'EN' },
  { id: 'thenews', label: 'The News', db: 'The News', lang: 'EN' },
  { id: 'jang', label: 'Jang', db: 'Jang', lang: 'UR' },
  { id: 'express', label: 'Express', db: 'Express', lang: 'UR' },
  { id: 'tribune', label: 'Tribune', db: 'Tribune', lang: 'EN' },
  { id: 'geo', label: 'Geo', db: 'Geo', lang: 'UR' },
];

/** What one day group asks for, as { productName (database name), quantity } - sent to the server. */
function buildItems(service, g) {
  if (service === 'milkman') {
    return MILK_PRODUCTS.filter((p) => g.milkProducts.includes(p.id)).map((p) => ({
      productName: p.db,
      quantity: g.productQtys[p.id] ?? p.def,
    }));
  }
  if (service === 'newspaper') {
    return NEWSPAPERS.filter((n) => g.papers.includes(n.id)).map((n) => ({ productName: n.db, quantity: 1 }));
  }
  if (service === 'garbage') return [{ productName: 'Garbage Collection', quantity: g.garbageKg }];
  return [];
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const FULL_DAYS = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

// ─── Types ─────────────────────────────────────────────────────────────────────

const newGroup = () => ({
  id: `g-${Date.now()}`,
  days: [],
  from: '06:00',
  to: '07:00',
  milkProducts: [],
  productQtys: {},
  papers: [],
  garbageKg: 1,
});

// ─── Stepper ─────────────────────────────────────────────────────────────────
function Stepper({ value, step, min = 0, unit, onChange }) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, Math.round((value - step) * 100) / 100))}
        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center active:scale-90 transition-all"
      >
        <Minus className="w-3 h-3 text-slate-600" />
      </button>
      <span className="text-sm font-bold text-slate-800 min-w-[44px] text-center">
        {value}
        {unit}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.round((value + step) * 100) / 100)}
        className="w-7 h-7 rounded-lg bg-blue-100 hover:bg-blue-200 flex items-center justify-center active:scale-90 transition-all"
      >
        <Plus className="w-3 h-3 text-blue-600" />
      </button>
    </div>
  );
}

// ─── Group card ───────────────────────────────────────────────────────────────
function GroupCard({ group, index, total, service, onChange, onRemove }) {
  const toggleDay = (d) => onChange({ days: group.days.includes(d) ? group.days.filter((x) => x !== d) : [...group.days, d] });

  const toggleMilk = (id) => {
    const next = group.milkProducts.includes(id) ? group.milkProducts.filter((x) => x !== id) : [...group.milkProducts, id];
    const qtys = { ...group.productQtys };
    if (!group.milkProducts.includes(id)) qtys[id] = MILK_PRODUCTS.find((p) => p.id === id).def;
    else delete qtys[id];
    onChange({ milkProducts: next, productQtys: qtys });
  };

  const togglePaper = (id) =>
    onChange({ papers: group.papers.includes(id) ? group.papers.filter((x) => x !== id) : [...group.papers, id] });

  const patchQty = (pid, qty) => onChange({ productQtys: { ...group.productQtys, [pid]: qty } });

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, scale: 0.97 }}
      transition={{ duration: 0.22 }}
      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
    >
      {/* Card header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-white/20 rounded-lg flex items-center justify-center">
            <span className="text-[11px] font-bold text-white">{index + 1}</span>
          </div>
          <span className="text-sm font-bold text-white">{group.days.length > 0 ? group.days.join(', ') : 'Select days below'}</span>
        </div>
        {total > 1 && (
          <button
            type="button"
            onClick={onRemove}
            className="w-6 h-6 bg-white/20 hover:bg-white/30 rounded-lg flex items-center justify-center transition-colors"
          >
            <X className="w-3.5 h-3.5 text-white" />
          </button>
        )}
      </div>

      <div className="p-4 space-y-4">
        {/* ── Day selector ── */}
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-2">Select Days *</p>
          <div className="flex gap-1.5 flex-wrap">
            {WEEKDAYS.map((d) => {
              const on = group.days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={`w-9 h-9 rounded-xl text-xs font-bold border-2 transition-all ${on ? 'bg-blue-600 border-blue-600 text-white shadow-sm' : 'border-slate-200 text-slate-500 hover:border-blue-300 bg-slate-50'}`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Time slot ── */}
        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
            <Clock className="w-3 h-3" /> Time Slot
          </p>
          <div className="flex items-center gap-2">
            <input
              type="time"
              value={group.from}
              onChange={(e) => onChange({ from: e.target.value })}
              className="flex-1 py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
            <span className="text-slate-400 text-xs font-bold px-1">to</span>
            <input
              type="time"
              value={group.to}
              onChange={(e) => onChange({ to: e.target.value })}
              className="flex-1 py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>
        </div>

        {/* ── Milkman options ── */}
        {service === 'milkman' && (
          <div className="space-y-3">
            <div>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-2">Milk Products *</p>
              <div className="flex flex-wrap gap-2">
                {MILK_PRODUCTS.map((p) => {
                  const on = group.milkProducts.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleMilk(p.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border-2 transition-all ${on ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 text-slate-600 hover:border-blue-300 bg-slate-50'}`}
                    >
                      {p.icon} {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity steppers */}
            <AnimatePresence>
              {group.milkProducts.length > 0 && (
                <motion.div
                  key="qtys"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-2">Quantities</p>
                  <div className="space-y-2">
                    {MILK_PRODUCTS.filter((p) => group.milkProducts.includes(p.id)).map((p) => (
                      <div key={p.id} className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
                        <span className="text-base">{p.icon}</span>
                        <span className="text-xs font-semibold text-slate-700 flex-1">{p.label}</span>
                        <Stepper
                          value={group.productQtys[p.id] ?? p.def}
                          step={p.step}
                          unit={p.unit}
                          min={p.step}
                          onChange={(qty) => patchQty(p.id, qty)}
                        />
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ── Newspaper options ── */}
        {service === 'newspaper' && (
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-2">Newspapers *</p>
            <div className="flex flex-wrap gap-2">
              {NEWSPAPERS.map((n) => {
                const on = group.papers.includes(n.id);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => togglePaper(n.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border-2 transition-all ${on ? 'bg-amber-500 border-amber-500 text-white' : 'border-slate-200 text-slate-600 hover:border-amber-300 bg-slate-50'}`}
                  >
                    📰 {n.label}
                    <span
                      className={`text-[9px] px-1 py-0.5 rounded font-bold ${on ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-500'}`}
                    >
                      {n.lang}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Garbage kg ── */}
        {service === 'garbage' && (
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-2">Estimated Garbage</p>
            <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
              <span className="text-base">🗑️</span>
              <span className="text-xs font-semibold text-slate-700 flex-1">Weight (approx.)</span>
              <Stepper value={group.garbageKg} step={0.5} unit="kg" min={0.5} onChange={(kg) => onChange({ garbageKg: kg })} />
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── Main ──────────────────────────────────────────────────────────────────────
export const RequestService = ({ initialService, onClose, onSendRequest }) => {
  const [step, setStep] = useState('details');
  const [selectedVisitor, setSelectedVisitor] = useState(null);

  const [service, setService] = useState(
    initialService === 'Milkman'
      ? 'milkman'
      : initialService === 'Newspaper'
        ? 'newspaper'
        : initialService === 'Garbage Collector'
          ? 'garbage'
          : '',
  );
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [groups, setGroups] = useState([newGroup()]);
  const [notes, setNotes] = useState('');
  const [formSnapshot, setFormSnapshot] = useState(null);
  const [matchedVisitors, setMatchedVisitors] = useState([]);
  const [searchingProviders, setSearchingProviders] = useState(false);
  const { sessionUser } = useAppState();

  const updateGroup = (id, patch) => setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));

  const removeGroup = (id) => setGroups((prev) => prev.filter((g) => g.id !== id));
  const addGroup = () => setGroups((prev) => [...prev, newGroup()]);

  const handleDetailsNext = async () => {
    if (!service) {
      toast.error('Please select a service type');
      return;
    }
    const allDays = groups.flatMap((g) => g.days);
    if (allDays.length === 0) {
      toast.error('Select at least one day in a group');
      return;
    }
    for (const g of groups) {
      if (g.days.length === 0) continue;
      if (service === 'milkman' && g.milkProducts.length === 0) {
        toast.error(`Select at least one milk product in group ${groups.indexOf(g) + 1}`);
        return;
      }
      if (service === 'newspaper' && g.papers.length === 0) {
        toast.error(`Select at least one newspaper in group ${groups.indexOf(g) + 1}`);
        return;
      }
    }
    setFormSnapshot({ service, startDate, groups, notes });
    if (!sessionUser?.userId) {
      toast.error('Please login again. Resident session is missing.');
      return;
    }
    setSearchingProviders(true);
    try {
      const active = groups.filter((g) => g.days.length > 0);
      const selectedDays = [...new Set(active.flatMap((g) => g.days.map((d) => FULL_DAYS[d] ?? d)))];
      const fromTime = active.map((g) => g.from).sort()[0] || '06:00';
      const toTime =
        active
          .map((g) => g.to)
          .sort()
          .slice(-1)[0] || '07:00';
      const serviceType = SERVICE_OPTIONS.find((x) => x.id === service)?.label || service;
      // Every group goes to the server with its OWN days, time window and products, so a provider is only
      // returned when he really covers all of it (e.g. Mon+Wed 6-7 AM cow milk; Tue 6 PM ghee).
      const groupsPayload = active.map((g) => ({
        days: g.days.map((d) => FULL_DAYS[d] ?? d),
        from: g.from,
        to: g.to,
        items: buildItems(service, g),
      }));
      const result = await findProvider({
        residentId: sessionUser.userId,
        startDate,
        serviceType,
        selectedDays,
        fromTime,
        toTime,
        groups: groupsPayload,
      });
      const rows = Array.isArray(result) ? result : result?.providers || [];
      const mapped = rows
        .map((row, index) => ({
          id: String(row.provider_id ?? row.providerId ?? row.id ?? ''),
          name: String(row.user_name ?? row.userName ?? row.name ?? `Provider ${index + 1}`),
          profession: String(row.service_type ?? row.serviceType ?? serviceType),
          distance: row.distance != null ? `${Number(row.distance).toFixed(1)} km` : 'Nearby',
          available: true,
          area: String(row.area ?? row.address_line ?? ''),
          estimatedMonthly: Number(row.estimated_monthly ?? 0),
          priceList: (row.price_list ?? []).map((p) => ({
            productName: String(p.productName),
            unit: String(p.unit),
            price: Number(p.price),
          })),
        }))
        .filter((v) => v.id);
      setMatchedVisitors(mapped);
      if (!mapped.length) toast.info('No nearby provider has availability during the requested hours on each selected day and offers the selected products.');
      setStep('visitors');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not find providers');
    } finally {
      setSearchingProviders(false);
    }
  };

  // ── Confirm ──
  if (step === 'confirm') {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 bg-white text-center">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6"
        >
          <CheckCircle2 className="w-10 h-10 text-green-600" />
        </motion.div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Request Sent!</h2>
        <p className="text-slate-500 mb-8 text-sm leading-relaxed">
          Your subscription request has been sent. You will be notified when the provider accepts.
        </p>
        <Button onClick={onClose} className="w-full max-w-xs">
          Back to Home
        </Button>
      </div>
    );
  }

  // ── Summary ──
  if (step === 'summary') {
    const vis = matchedVisitors.find((v) => v.id === selectedVisitor);
    const svcLabel = SERVICE_OPTIONS.find((s) => s.id === formSnapshot?.service)?.label ?? '';
    const activeGroups = (formSnapshot?.groups ?? []).filter((g) => g.days.length > 0);
    const priceOf = (dbName) => vis?.priceList?.find((p) => p.productName.toLowerCase() === dbName.toLowerCase())?.price;
    const rates = vis?.priceList?.length ? vis.priceList : undefined;

    const totalMonthly = vis?.estimatedMonthly ?? 0;

    return (
      <div className="h-full flex flex-col bg-slate-50">
        <div className="p-4 bg-white border-b border-slate-100 flex items-center gap-3 shadow-sm">
          <button onClick={() => setStep('visitors')} className="p-2 hover:bg-slate-100 rounded-full">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Booking Summary</h1>
            <p className="text-xs text-slate-400">Review before confirming</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-28">
          {/* Provider card */}
          {vis && (
            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-4 flex items-center gap-3">
              <Initials name={vis.name} className="w-14 h-14 rounded-full ring-2 ring-white/40 text-lg" />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-white text-base">{vis.name}</p>
                <p className="text-blue-200 text-xs">{vis.profession}</p>
                <p className="mt-1.5 flex items-center gap-1 text-[10px] text-blue-200">
                  <MapPin className="w-3 h-3" />
                  {vis.distance} away
                </p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-[10px] text-blue-200">Service</p>
                <p className="text-sm font-bold text-white">{svcLabel}</p>
              </div>
            </div>
          )}

          {/* Start date */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <CalendarDays className="w-4 h-4 text-green-600" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-wide font-semibold">Start Date</p>
                <p className="text-sm font-bold text-slate-800">
                  {new Date(formSnapshot?.startDate + 'T00:00:00').toLocaleDateString('en-PK', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
            </div>
          </div>

          {/* Schedule groups — full detail */}
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">Delivery Schedule</p>
            {activeGroups.map((g, i) => (
              <div key={g.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                {/* Group header */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                  <span className="w-5 h-5 bg-blue-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center flex-shrink-0">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-blue-800">
                      {g.days.length === 7 ? 'Every Day' : g.days.map((d) => FULL_DAYS[d] ?? d).join(' · ')}
                    </p>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200 flex-shrink-0">
                    {g.days.length}×/week
                  </span>
                </div>

                <div className="p-4 space-y-3">
                  {/* Time slot */}
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <span className="text-slate-700 font-medium">
                      {g.from} – {g.to}
                    </span>
                    <span className="ml-auto text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">Delivery window</span>
                  </div>

                  {/* Products / items */}
                  {formSnapshot.service === 'milkman' && (
                    <div className="space-y-2">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                        <Package className="w-3 h-3" /> Items ordered
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {Object.entries(g.productQtys).map(([pid, qty]) => {
                          const p = MILK_PRODUCTS.find((x) => x.id === pid);
                          if (!p) return null;
                          const rate = priceOf(p.db);
                          const lineTotal = rate ? qty * rate : null;
                          return (
                            <div key={pid} className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                              <div className="flex items-center gap-1.5 mb-1">
                                <span className="text-sm">{p.icon}</span>
                                <span className="text-xs font-semibold text-slate-700 truncate">{p.label}</span>
                              </div>
                              <p className="text-xs font-bold text-blue-700">
                                {qty} {p.unit}
                              </p>
                              {rate && (
                                <p className="text-[10px] text-slate-400 mt-0.5">
                                  @ Rs.{rate}/{p.unit}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {formSnapshot.service === 'newspaper' && g.papers.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                        <Package className="w-3 h-3" /> Newspapers selected
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {g.papers.map((id) => {
                          const n = NEWSPAPERS.find((x) => x.id === id);
                          return n ? (
                            <span
                              key={id}
                              className="flex items-center gap-1 px-2.5 py-1 bg-indigo-50 border border-indigo-200 rounded-full text-xs font-semibold text-indigo-700"
                            >
                              📰 {n.label}
                              <span className="text-[9px] font-bold text-indigo-400">{n.lang}</span>
                            </span>
                          ) : null;
                        })}
                      </div>
                      <p className="text-xs text-slate-500">
                        {g.papers
                          .map((id) => NEWSPAPERS.find((n) => n.id === id))
                          .filter(Boolean)
                          .map((n) => `${n.label} Rs. ${priceOf(n.db) ?? '—'}`)
                          .join(' · ')}
                      </p>
                    </div>
                  )}

                  {formSnapshot.service === 'garbage' && (
                    <div className="flex items-center justify-between bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div className="flex items-center gap-2">
                        <span className="text-base">🗑️</span>
                        <div>
                          <p className="text-xs font-semibold text-slate-700">Estimated Garbage</p>
                          {priceOf('Garbage Collection') != null && (
                            <p className="text-[10px] text-slate-400">@ Rs. {priceOf('Garbage Collection')}/kg</p>
                          )}
                        </div>
                      </div>
                      <p className="text-sm font-bold text-slate-800">~{g.garbageKg} kg/day</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Pricing breakdown */}
          {totalMonthly > 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-4 py-3 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-slate-100 flex items-center gap-2">
                <Banknote className="w-4 h-4 text-emerald-600" />
                <p className="text-xs font-bold text-emerald-800 uppercase tracking-wide">Provider Pricing</p>
              </div>
              <div className="p-4 space-y-3">
                {/* The provider's own rates for what you ordered */}
                <div className="space-y-2">
                  {(rates ?? [])
                    .filter((r) =>
                      activeGroups.some((g) =>
                        buildItems(formSnapshot.service, g).some((it) => it.productName.toLowerCase() === r.productName.toLowerCase()),
                      ),
                    )
                    .map((r) => (
                      <div key={r.productName} className="flex justify-between text-xs text-slate-600">
                        <span>{r.productName}</span>
                        <span className="font-semibold">
                          Rs. {r.price} / {r.unit}
                        </span>
                      </div>
                    ))}
                </div>

                <div className="border-t border-dashed border-slate-200 pt-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500">Estimated first-month total</p>
                    <p className="text-[10px] text-slate-400">From the start date through month-end</p>
                  </div>
                  <p className="text-xl font-black text-emerald-700">Rs. {totalMonthly.toLocaleString('en-PK')}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-white border-t border-slate-100 shadow-lg">
          <Button
            onClick={async () => {
              const vis = matchedVisitors.find((v) => v.id === selectedVisitor);
              const svcLabel = SERVICE_OPTIONS.find((s) => s.id === formSnapshot?.service)?.label ?? formSnapshot?.service ?? '';
              let savedRequestId = null;
              if (vis && formSnapshot && sessionUser?.userId) {
                const activeGroups = formSnapshot.groups.filter((g) => g.days.length > 0);
                try {
                  const saved = await createServiceRequest({
                    residentId: sessionUser.userId,
                    providerId: Number(vis.id),
                    serviceType: SERVICE_OPTIONS.find((s) => s.id === formSnapshot.service)?.label || svcLabel,
                    startDate: formSnapshot.startDate,
                    notes: formSnapshot.notes,
                    groups: activeGroups.map((g) => ({
                      days: g.days.map((d) => FULL_DAYS[d] ?? d),
                      from: g.from,
                      to: g.to,
                      items: buildItems(formSnapshot.service, g),
                    })),
                  });
                  savedRequestId = Number(saved?.requestId ?? saved?.RequestId);
                  toast.success(saved?.message || 'Service request saved to database');
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : 'Could not save service request');
                  return;
                }
              }
              if (onSendRequest && vis && formSnapshot) {
                onSendRequest({
                  id: savedRequestId ? `db-${savedRequestId}` : `req-${Date.now()}`,
                  residentName: sessionUser.name,
                  residentAddress: '',
                  serviceLabel: svcLabel,
                  providerName: vis.name,
                  startDate: formSnapshot.startDate,
                  scheduleGroups: formSnapshot.groups
                    .filter((g) => g.days.length > 0)
                    .map((g) => ({
                      days: g.days,
                      from: g.from,
                      to: g.to,
                      details:
                        formSnapshot.service === 'milkman'
                          ? Object.entries(g.productQtys)
                              .map(([pid, qty]) => {
                                const p = MILK_PRODUCTS.find((x) => x.id === pid);
                                return p ? `${p.label}: ${qty}${p.unit}` : null;
                              })
                              .filter(Boolean)
                              .join(', ')
                          : formSnapshot.service === 'newspaper'
                            ? g.papers
                                .map((id) => NEWSPAPERS.find((n) => n.id === id)?.label)
                                .filter(Boolean)
                                .join(', ')
                            : `~${g.garbageKg} kg`,
                    })),
                  timestamp: new Date(),
                  status: 'pending',
                });
              }
              setStep('confirm');
              setTimeout(onClose, 2200);
            }}
            className="w-full h-12 text-base bg-green-600 hover:bg-green-700"
          >
            <CheckCircle2 className="w-5 h-5 mr-2" /> Confirm Booking
          </Button>
        </div>
      </div>
    );
  }

  // ── Visitors ──
  if (step === 'visitors') {
    return (
      <div className="h-full flex flex-col bg-slate-50">
        <div className="p-4 bg-white border-b border-slate-100 flex items-center gap-3 shadow-sm">
          <button onClick={() => setStep('details')} className="p-2 hover:bg-slate-100 rounded-full">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Select Provider</h1>
          </div>
        </div>
        <div key="provider-results" className="flex-1 overflow-y-auto p-4 space-y-3 pb-24">
          {searchingProviders ? (
            <p className="text-sm text-slate-500 py-6 text-center">Finding nearby providers...</p>
          ) : (
            matchedVisitors
              .filter((v) => v.available)
              .map((visitor, i) => (
                <motion.div
                  key={visitor.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.07 }}
                >
                  <Card
                    onClick={() => setSelectedVisitor(visitor.id)}
                    className={`p-4 cursor-pointer transition-all border-2 ${selectedVisitor === visitor.id ? 'border-blue-500 bg-blue-50/30' : 'border-transparent hover:border-slate-200'}`}
                  >
                    <div className="flex gap-3">
                      <Initials name={visitor.name} className="w-14 h-14 rounded-full flex-shrink-0 text-lg" />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-900 text-sm">{visitor.name}</p>
                        <p className="text-xs text-slate-500 mb-1.5">
                          {visitor.profession}
                          {visitor.area ? ` · ${visitor.area}` : ''}
                        </p>
                        {!!visitor.estimatedMonthly && (
                          <p className="text-xs font-semibold text-emerald-700 mb-1">
                            ≈ Rs. {visitor.estimatedMonthly.toLocaleString('en-PK')} first month
                          </p>
                        )}
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {visitor.distance}
                          </span>
                          <span className="text-green-600 font-medium">Accepting</span>
                        </div>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))
          )}
        </div>
        <div className="p-4 bg-white border-t border-slate-100 shadow-lg">
          <Button disabled={!selectedVisitor} onClick={() => setStep('summary')} className="w-full h-12 text-base">
            Review Booking
          </Button>
        </div>
      </div>
    );
  }

  // ── DETAILS ───────────────────────────────────────────────────────────────────
  return (
    <div className="h-full flex flex-col bg-slate-50">
      <div className="bg-gradient-to-br from-blue-600 to-indigo-700 pt-10 pb-5 px-5">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center">
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-white">New Subscription</h1>
            <p className="text-blue-100 text-xs">Configure your service schedule</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5 pb-24">
        {/* ── Service type ── */}
        <SettingsCard title="Service Type *">
          <div className="grid grid-cols-3 gap-2">
            {SERVICE_OPTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setService(s.id);
                  setGroups([newGroup()]);
                }}
                className={`flex flex-col items-center gap-2 p-3.5 rounded-2xl border-2 transition-all ${service === s.id ? 'border-blue-500 bg-blue-50 shadow-sm' : 'border-slate-200 bg-white hover:border-blue-200'}`}
              >
                <span className="text-2xl">{s.icon}</span>
                <span
                  className={`text-[11px] font-bold text-center leading-tight ${service === s.id ? 'text-blue-700' : 'text-slate-500'}`}
                >
                  {s.label}
                </span>
                <div
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${service === s.id ? 'border-blue-500 bg-blue-500' : 'border-slate-300'}`}
                >
                  {service === s.id && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                </div>
              </button>
            ))}
          </div>
        </SettingsCard>
        {/* ── Start Date ── */}
        <SettingsCard title="Start Date">
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full pl-10 pr-3 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>
        </SettingsCard>

        {/* ── Day groups ── */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <div className="w-1 h-4 bg-blue-500 rounded-full" />
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">Schedule Groups</p>
            <span className="ml-auto text-xs text-slate-400">
              {groups.length} group{groups.length !== 1 ? 's' : ''}
            </span>
          </div>
          <p className="text-xs text-slate-400 px-1">
            Each group = a set of days sharing the same time &amp; service details. Add multiple groups for different day combinations.
          </p>

          <AnimatePresence mode="popLayout">
            {groups.map((group, i) => (
              <GroupCard
                key={group.id}
                group={group}
                index={i}
                total={groups.length}
                service={service}
                onChange={(patch) => updateGroup(group.id, patch)}
                onRemove={() => removeGroup(group.id)}
              />
            ))}
          </AnimatePresence>

          {/* Add group button */}
          <motion.button
            layout
            type="button"
            onClick={addGroup}
            className="w-full flex items-center justify-center gap-2 py-3.5 border-2 border-dashed border-blue-300 rounded-2xl text-blue-600 text-sm font-bold hover:bg-blue-50 active:scale-95 transition-all"
          >
            <Plus className="w-5 h-5" />
            Add Another Day Group
          </motion.button>
        </div>

        {/* ── Notes ── */}
        <SettingsCard title="Additional Notes">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any specific requirements…"
            className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 min-h-[72px] resize-none"
          />
        </SettingsCard>
      </div>

      <div className="p-4 bg-white border-t border-slate-100 shadow-lg">
        <Button onClick={handleDetailsNext} className="w-full h-12 text-base">
          Find Providers
        </Button>
      </div>
    </div>
  );
};

// ─── Small helpers ─────────────────────────────────────────────────────────────
function SettingsCard({ title, children }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
      <div className="flex items-center gap-2">
        <div className="w-1 h-4 bg-blue-500 rounded-full" />
        <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">{title}</p>
      </div>
      {children}
    </div>
  );
}
