'use client';

import React, { useState } from 'react';
import { User, Mail, Lock, Eye, EyeOff, Phone, ChevronLeft, Clock, Home, Briefcase, Plus, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

import SignupLocationPicker from '@/components/auth/SignupLocationPicker';
import { saveProviderProducts } from '@/services/communityService';
import { register as apiRegister } from '@/services/authService';
import { createShift, getProviderByUserId } from '@/services/shiftService';
import { readProviderId } from '@/utils/apiHelpers';

/**
 * UNIFIED SIGNUP - one sign-up form for BOTH residents and visitors (service providers).
 * The user picks the role on this screen. Visitors get extra fields: service radius, the
 * service they offer (with products / prices) and their SHIFTS - each shift has a name,
 * a time window and the DAYS of the week on which the visitor provides the service.
 * (Residents request service for certain days, so a visitor can only be found for the days he saved here.)
 */

const SERVICES = [
  { id: 'milkman', label: 'Milkman', icon: '🥛' },
  { id: 'garbage', label: 'Garbage Collector', icon: '🗑️' },
  { id: 'newspaper', label: 'Newspaper', icon: '📰' },
];

const MILK_PRODUCTS = [
  { id: 'cow', label: 'Cow Milk', icon: '🐄', unit: 'per Liter' },
  { id: 'goat', label: 'Goat Milk', icon: '🐐', unit: 'per Liter' },
  { id: 'camel', label: 'Camel Milk', icon: '🐪', unit: 'per Liter' },
  { id: 'cheese', label: 'Cheese', icon: '🧀', unit: 'per Kg' },
  { id: 'butter', label: 'Butter/Ghee', icon: '🧈', unit: 'per Kg' },
];

const NEWSPAPER_TYPES = [
  { id: 'dawn', label: 'Dawn', lang: 'EN' },
  { id: 'thenews', label: 'The News', lang: 'EN' },
  { id: 'jang', label: 'Jang', lang: 'UR' },
  { id: 'express', label: 'Express', lang: 'UR' },
  { id: 'tribune', label: 'Tribune', lang: 'EN' },
  { id: 'geo', label: 'Geo', lang: 'UR' },
];

// The exact product names stored in the database (Product table)
const MILK_DB_NAMES = { cow: 'Cow Milk', goat: 'Goat Milk', camel: 'Camel Milk', cheese: 'Cheese', butter: 'Butter / Ghee' };
const NEWSPAPER_DB_NAMES = { dawn: 'Dawn', thenews: 'The News', jang: 'Jang', express: 'Express', tribune: 'Tribune', geo: 'Geo' };

const GENDERS = ['Male', 'Female', 'Other'];

/** Days of the week, in the short form the backend stores in Shift.days (e.g. "Mon,Tue,Wed"). */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const emptyForm = () => ({
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  gender: '',
  contact: '',
  lat: '',
  lng: '',
  country: '',
  province: '',
  city: '',
  area: '',
  address: '',
  pinX: 0,
  pinY: 0,
  mapTapped: false,
  role: '',
  service: '',
  milkProducts: [],
  productPrices: {},
  newspaperTypes: [],
  newspaperPrice: '',
  garbagePrice: '',
  timeSlots: [{ id: Date.now(), label: 'Morning Route', from: '06:00', to: '07:00', days: [...DAYS] }],
  serviceRadiusKm: '5',
});

const inputCls =
  'w-full py-3 pl-10 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 placeholder:text-slate-300 transition-all';

function SectionLabel({ children }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <div className="w-1 h-4 bg-blue-500 rounded-full" />
      <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">{children}</span>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export const UnifiedSignup = ({ onLoginAsVisitor, onLoginAsResident, onBack, onGoToLogin }) => {
  const [showPw, setShowPw] = useState(false);
  const [showCPw, setShowCPw] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [pickedLocation, setPickedLocation] = useState(null);

  const patch = (p) => setForm((prev) => ({ ...prev, ...p }));

  const isVisitor = form.role === 'visitor';
  const isResident = form.role === 'resident';

  const handleLocationChange = (location) => {
    setPickedLocation(location);
    patch({
      lat: String(location.latitude),
      lng: String(location.longitude),
      address: location.address,
      city: location.city,
      area: location.area,
      province: location.province,
      country: location.country,
      mapTapped: true,
    });
  };

  // Time slots (shifts)
  const addSlot = () =>
    patch({ timeSlots: [...form.timeSlots, { id: Date.now(), label: '', from: '07:00', to: '08:00', days: [...DAYS] }] });
  const removeSlot = (id) => patch({ timeSlots: form.timeSlots.filter((s) => s.id !== id) });
  const patchSlot = (id, field, val) => patch({ timeSlots: form.timeSlots.map((s) => (s.id === id ? { ...s, [field]: val } : s)) });
  const setSlotDays = (id, days) => patch({ timeSlots: form.timeSlots.map((s) => (s.id === id ? { ...s, days } : s)) });
  const toggleDay = (id, day) =>
    patch({
      timeSlots: form.timeSlots.map((s) => {
        if (s.id !== id) return s;
        const days = s.days.includes(day) ? s.days.filter((d) => d !== day) : [...s.days, day];
        return { ...s, days: DAYS.filter((d) => days.includes(d)) }; // always keep Mon..Sun order
      }),
    });

  // Create a real account in the backend database.
  const handleSignup = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.password) {
      toast.error('Fill in all required fields');
      return;
    }
    if (form.password !== form.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (!form.mapTapped) {
      toast.error('Select your address on the map');
      return;
    }
    if (!form.role) {
      toast.error('Please select your role');
      return;
    }
    if (isVisitor) {
      const radius = Number(form.serviceRadiusKm);
      if (!Number.isInteger(radius) || radius < 1 || radius > 500) {
        toast.error('Enter a whole number between 1 and 500 km for the service radius');
        return;
      }
      if (!form.service) {
        toast.error('Please select a service');
        return;
      }
      if (form.service === 'milkman' && !form.milkProducts.length) {
        toast.error('Select at least one milk product');
        return;
      }
      if (form.service === 'milkman' && form.milkProducts.some((id) => !(Number(form.productPrices[id]) > 0))) {
        toast.error('Set a price for every product you sell');
        return;
      }
      if (form.service === 'newspaper' && !form.newspaperTypes.length) {
        toast.error('Select at least one newspaper');
        return;
      }
      if (form.service === 'newspaper' && !(Number(form.newspaperPrice) > 0)) {
        toast.error('Set the price per newspaper');
        return;
      }
      if (!form.timeSlots.length || form.timeSlots.some((slot) => !slot.label.trim())) {
        toast.error('Add a name for every shift');
        return;
      }
      if (form.timeSlots.some((slot) => slot.days.length === 0)) {
        toast.error('Select at least one service day for every shift');
        return;
      }
    }
    const serviceId = form.service === 'milkman' ? 1 : form.service === 'garbage' ? 2 : form.service === 'newspaper' ? 3 : undefined;
    try {
      const user = await apiRegister({
        name: form.name.trim(),
        email: form.email,
        password: form.password,
        role: isVisitor ? 'PROVIDER' : 'RESIDENT',
        gender: form.gender || undefined,
        contactNo: form.contact || undefined,
        country: form.country || 'Pakistan',
        province: form.province || 'Punjab',
        city: form.city,
        area: form.area,
        addressLine: form.address,
        latitude: Number(form.lat),
        longitude: Number(form.lng),
        serviceId,
        serviceRadiusKm: isVisitor ? Number(form.serviceRadiusKm) : undefined,
      });
      const shifts = form.timeSlots.map((slot) => ({
        id: `shift-${slot.id}`,
        label: slot.label.trim(),
        from: slot.from,
        to: slot.to,
        days: slot.days,
      }));
      if (user.role === 'PROVIDER') {
        try {
          const provider = await getProviderByUserId(user.userId);
          const providerId = readProviderId(provider);
          if (!providerId) throw new Error('Provider ID backend se nahi mila.');
          // every shift is saved WITH its days, so residents are matched on the days the visitor works
          await Promise.all(
            form.timeSlots.map((slot) =>
              createShift(providerId, {
                label: slot.label.trim(),
                from: slot.from,
                to: slot.to,
                days: slot.days.join(','),
              }),
            ),
          );
          // The products he sells + his prices are saved too - the resident search matches on them
          // (e.g. a resident who wants Camel Milk only sees providers who really sell Camel Milk).
          const products =
            form.service === 'milkman'
              ? form.milkProducts.map((id) => ({ productName: MILK_DB_NAMES[id] ?? id, price: Number(form.productPrices[id]) || 0 }))
              : form.service === 'newspaper'
                ? form.newspaperTypes.map((id) => ({ productName: NEWSPAPER_DB_NAMES[id] ?? id, price: Number(form.newspaperPrice) || 0 }))
                : [{ productName: 'Garbage Collection', price: Number(form.garbagePrice) || 0 }];
          await saveProviderProducts(providerId, products);
        } catch (shiftError) {
          toast.error(
            shiftError instanceof Error
              ? `Account ban gaya, lekin shifts/products save nahi huay: ${shiftError.message}`
              : 'Account ban gaya, lekin shifts/products save nahi huay',
          );
        }
        onLoginAsVisitor(user, shifts);
      } else {
        onLoginAsResident(user);
      }
      toast.success('Account created successfully!');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Signup failed');
    }
  };

  return (
    <div className="h-full bg-slate-50 overflow-y-auto pb-10">
      {/* Header */}
      <div className="bg-gradient-to-br from-blue-600 to-indigo-700 pt-10 pb-5 px-5">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center">
            <ChevronLeft className="w-5 h-5 text-white" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-white">Create Account</h1>
            <p className="text-blue-100 text-xs">Fill in your details to get started</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSignup} className="p-5 space-y-4">
        {/* ── Personal Info ── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
          <SectionLabel>Personal Information</SectionLabel>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">Full Name</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={form.name}
                onChange={(e) => patch({ name: e.target.value })}
                placeholder="Your full name"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="email"
                value={form.email}
                onChange={(e) => patch({ email: e.target.value })}
                placeholder="you@email.com"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type={showPw ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => patch({ password: e.target.value })}
                placeholder="Min. 8 characters"
                className={`${inputCls} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPw((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">Confirm Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type={showCPw ? 'text' : 'password'}
                value={form.confirmPassword}
                onChange={(e) => patch({ confirmPassword: e.target.value })}
                placeholder="Repeat password"
                className={`${inputCls} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowCPw((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showCPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">Gender</label>
            <div className="flex gap-2">
              {GENDERS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => patch({ gender: g })}
                  className={`flex-1 py-2 rounded-xl text-xs font-semibold border-2 transition-all ${form.gender === g ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 text-slate-600 hover:border-blue-300'}`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">Contact Number</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="tel"
                value={form.contact}
                onChange={(e) => patch({ contact: e.target.value })}
                placeholder="0300-1234567"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* ── Address ── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <SectionLabel>Address</SectionLabel>
          <p className="text-xs text-slate-400 mb-3">Search your address or open the full-screen map and drop a pin.</p>
          <SignupLocationPicker value={pickedLocation} onChange={handleLocationChange} />
          {form.mapTapped && (
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
              <p>Latitude: {form.lat}</p>
              <p>Longitude: {form.lng}</p>
              <p className="col-span-2">{form.address}</p>
            </div>
          )}
        </div>

        {/* ── Role Selector ── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
          <SectionLabel>Select Role</SectionLabel>
          <div className="grid grid-cols-2 gap-3">
            {/* Resident */}
            <button
              type="button"
              onClick={() => patch({ role: 'resident' })}
              className={`flex flex-col items-center gap-2.5 p-4 rounded-2xl border-2 transition-all ${isResident ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-indigo-200 bg-slate-50'}`}
            >
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${isResident ? 'bg-indigo-500' : 'bg-slate-200'}`}
              >
                <Home className={`w-6 h-6 ${isResident ? 'text-white' : 'text-slate-400'}`} />
              </div>
              <p className={`text-sm font-bold ${isResident ? 'text-indigo-700' : 'text-slate-700'}`}>Resident</p>
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${isResident ? 'border-indigo-500 bg-indigo-500' : 'border-slate-300'}`}
              >
                {isResident && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
            </button>

            {/* Visitor */}
            <button
              type="button"
              onClick={() => patch({ role: 'visitor' })}
              className={`flex flex-col items-center gap-2.5 p-4 rounded-2xl border-2 transition-all ${isVisitor ? 'border-teal-500 bg-teal-50' : 'border-slate-200 hover:border-teal-200 bg-slate-50'}`}
            >
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${isVisitor ? 'bg-teal-500' : 'bg-slate-200'}`}
              >
                <Briefcase className={`w-6 h-6 ${isVisitor ? 'text-white' : 'text-slate-400'}`} />
              </div>
              <p className={`text-sm font-bold ${isVisitor ? 'text-teal-700' : 'text-slate-700'}`}>Visitor</p>
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${isVisitor ? 'border-teal-500 bg-teal-500' : 'border-slate-300'}`}
              >
                {isVisitor && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
            </button>
          </div>
        </div>

        {/* ── Visitor-only extra fields ── */}
        <AnimatePresence>
          {isVisitor && (
            <motion.div
              key="visitor-extras"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.25 }}
              className="space-y-4"
            >
              {/* Visitor service coverage radius */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-2">
                <SectionLabel>Service Radius (km) *</SectionLabel>
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={form.serviceRadiusKm}
                  onChange={(event) => patch({ serviceRadiusKm: event.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-teal-500"
                />
                <p className="text-xs text-slate-500">Residents within this distance of your pinned location can find your service.</p>
              </div>

              {/* Service */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
                <SectionLabel>Service *</SectionLabel>
                <div className="space-y-2">
                  {SERVICES.map((s) => (
                    <div key={s.id}>
                      <button
                        type="button"
                        onClick={() => patch({ service: s.id, milkProducts: [], productPrices: {} })}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all ${form.service === s.id ? 'border-teal-500 bg-teal-50' : 'border-slate-100 bg-slate-50 hover:border-teal-200'}`}
                      >
                        <span className="text-xl">{s.icon}</span>
                        <span className={`text-sm font-bold flex-1 ${form.service === s.id ? 'text-teal-800' : 'text-slate-700'}`}>
                          {s.label}
                        </span>
                        <div
                          className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all ${form.service === s.id ? 'border-teal-500 bg-teal-500' : 'border-slate-300'}`}
                        >
                          {form.service === s.id && <div className="w-2 h-2 rounded-full bg-white" />}
                        </div>
                      </button>

                      {/* ── Milkman sub-options ── */}
                      <AnimatePresence>
                        {form.service === 'milkman' && s.id === 'milkman' && (
                          <motion.div
                            key="milk-opts"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-3 pl-2 space-y-3">
                              <p className="text-xs font-bold text-slate-500">Select Products (multi-select) *</p>
                              <div className="flex flex-wrap gap-2">
                                {MILK_PRODUCTS.map((mp) => {
                                  const on = form.milkProducts.includes(mp.id);
                                  return (
                                    <button
                                      key={mp.id}
                                      type="button"
                                      onClick={() => {
                                        const next = on ? form.milkProducts.filter((x) => x !== mp.id) : [...form.milkProducts, mp.id];
                                        const prices = { ...form.productPrices };
                                        if (!on) prices[mp.id] = prices[mp.id] ?? '';
                                        else delete prices[mp.id];
                                        patch({ milkProducts: next, productPrices: prices });
                                      }}
                                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border-2 transition-all ${on ? 'bg-teal-600 border-teal-600 text-white' : 'border-slate-200 text-slate-600 hover:border-teal-300 bg-slate-50'}`}
                                    >
                                      <span>{mp.icon}</span> {mp.label}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Price fields for each selected product */}
                              <AnimatePresence>
                                {form.milkProducts.length > 0 && (
                                  <motion.div
                                    key="milk-prices"
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="overflow-hidden space-y-2"
                                  >
                                    <p className="text-xs font-bold text-slate-500 pt-1">Set Your Prices (Rs.)</p>
                                    {MILK_PRODUCTS.filter((mp) => form.milkProducts.includes(mp.id)).map((mp) => (
                                      <div
                                        key={mp.id}
                                        className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5"
                                      >
                                        <span className="text-base flex-shrink-0">{mp.icon}</span>
                                        <span className="text-xs font-semibold text-slate-700 flex-1">{mp.label}</span>
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-xs text-slate-400">Rs.</span>
                                          <input
                                            type="number"
                                            min="0"
                                            inputMode="numeric"
                                            value={form.productPrices[mp.id] ?? ''}
                                            onChange={(e) => patch({ productPrices: { ...form.productPrices, [mp.id]: e.target.value } })}
                                            placeholder="0"
                                            className="w-20 py-1.5 px-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-right focus:outline-none focus:ring-2 focus:ring-teal-300"
                                          />
                                          <span className="text-[10px] text-slate-400 whitespace-nowrap">{mp.unit}</span>
                                        </div>
                                      </div>
                                    ))}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* ── Newspaper sub-options ── */}
                      <AnimatePresence>
                        {form.service === 'newspaper' && s.id === 'newspaper' && (
                          <motion.div
                            key="np-opts"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-3 pl-2 space-y-3">
                              <p className="text-xs font-bold text-slate-500">Newspapers You Sell (multi-select) *</p>
                              <div className="flex flex-wrap gap-2">
                                {NEWSPAPER_TYPES.map((n) => {
                                  const on = form.newspaperTypes.includes(n.id);
                                  return (
                                    <button
                                      key={n.id}
                                      type="button"
                                      onClick={() =>
                                        patch({
                                          newspaperTypes: on
                                            ? form.newspaperTypes.filter((x) => x !== n.id)
                                            : [...form.newspaperTypes, n.id],
                                        })
                                      }
                                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border-2 transition-all ${on ? 'bg-teal-600 border-teal-600 text-white' : 'border-slate-200 text-slate-600 hover:border-teal-300 bg-slate-50'}`}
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
                              {/* Price */}
                              <p className="text-xs font-bold text-slate-500 pt-1">Pricing</p>
                              <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
                                <span className="text-base">📰</span>
                                <span className="text-xs font-semibold text-slate-700 flex-1">Charge per Newspaper</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs text-slate-400">Rs.</span>
                                  <input
                                    type="number"
                                    min="0"
                                    inputMode="numeric"
                                    value={form.newspaperPrice}
                                    onChange={(e) => patch({ newspaperPrice: e.target.value })}
                                    placeholder="0"
                                    className="w-20 py-1.5 px-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-right focus:outline-none focus:ring-2 focus:ring-teal-300"
                                  />
                                  <span className="text-[10px] text-slate-400">/ piece</span>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* ── Garbage price ── */}
                      <AnimatePresence>
                        {form.service === 'garbage' && s.id === 'garbage' && (
                          <motion.div
                            key="gc-price"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-3 pl-2">
                              <p className="text-xs font-bold text-slate-500 mb-2">Pricing</p>
                              <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
                                <span className="text-base">🗑️</span>
                                <span className="text-xs font-semibold text-slate-700 flex-1">Charge per Kg</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs text-slate-400">Rs.</span>
                                  <input
                                    type="number"
                                    min="0"
                                    inputMode="numeric"
                                    value={form.garbagePrice}
                                    onChange={(e) => patch({ garbagePrice: e.target.value })}
                                    placeholder="0"
                                    className="w-20 py-1.5 px-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-right focus:outline-none focus:ring-2 focus:ring-teal-300"
                                  />
                                  <span className="text-[10px] text-slate-400">/ kg</span>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>
              </div>

              {/* Time Slots */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <SectionLabel>Service Time Slots *</SectionLabel>
                <p className="text-xs text-slate-400 mb-3">
                  Set the days and the time windows when you provide service. Residents can only request days you cover.
                </p>

                <div className="space-y-2.5">
                  {form.timeSlots.map((slot, idx) => (
                    <motion.div
                      key={slot.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="rounded-2xl border border-slate-100 bg-slate-50 p-3"
                    >
                      <div className="mb-2 flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-teal-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-[10px] font-bold text-teal-600">{idx + 1}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500">Shift name *</label>
                          <input
                            type="text"
                            value={slot.label}
                            onChange={(e) => patchSlot(slot.id, 'label', e.target.value)}
                            placeholder="e.g. Morning Route"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-teal-300"
                          />
                        </div>
                        {form.timeSlots.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeSlot(slot.id)}
                            className="mt-4 w-7 h-7 rounded-lg bg-red-50 border border-red-100 flex items-center justify-center flex-shrink-0 hover:bg-red-100 active:scale-90 transition-all"
                          >
                            <X className="w-3.5 h-3.5 text-red-400" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1 relative">
                          <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-teal-500 pointer-events-none" />
                          <input
                            type="time"
                            value={slot.from}
                            onChange={(e) => patchSlot(slot.id, 'from', e.target.value)}
                            className="w-full pl-8 pr-2 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300 focus:border-teal-400"
                          />
                        </div>

                        <span className="text-slate-400 text-xs font-bold flex-shrink-0">to</span>

                        <div className="flex-1 relative">
                          <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-teal-500 pointer-events-none" />
                          <input
                            type="time"
                            value={slot.to}
                            onChange={(e) => patchSlot(slot.id, 'to', e.target.value)}
                            className="w-full pl-8 pr-2 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300 focus:border-teal-400"
                          />
                        </div>
                      </div>

                      {/* Service days for this shift */}
                      <div className="mt-3">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Service days *</label>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSlotDays(slot.id, [...DAYS])}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-teal-100 hover:text-teal-700"
                            >
                              Every day
                            </button>
                            <button
                              type="button"
                              onClick={() => setSlotDays(slot.id, DAYS.slice(0, 5))}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-teal-100 hover:text-teal-700"
                            >
                              Mon–Fri
                            </button>
                            <button
                              type="button"
                              onClick={() => setSlotDays(slot.id, DAYS.slice(5))}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-teal-100 hover:text-teal-700"
                            >
                              Weekend
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-7 gap-1.5">
                          {DAYS.map((day) => {
                            const on = slot.days.includes(day);
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => toggleDay(slot.id, day)}
                                className={`rounded-lg border-2 py-1.5 text-[11px] font-bold transition-all ${on ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-500 hover:border-teal-300'}`}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>
                        {slot.days.length === 0 && <p className="mt-1 text-[10px] font-semibold text-red-500">Select at least one day.</p>}
                      </div>
                    </motion.div>
                  ))}
                </div>

                {/* Add slot button */}
                <button
                  type="button"
                  onClick={addSlot}
                  className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-teal-300 rounded-xl text-teal-600 text-sm font-semibold hover:bg-teal-50 active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  Add Time Slot
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Create Account ── */}
        <button
          type="submit"
          className={`w-full py-4 text-white font-bold rounded-2xl active:scale-95 transition-all shadow-lg text-base ${isVisitor ? 'bg-teal-600 hover:bg-teal-700' : 'bg-blue-600 hover:bg-blue-700'}`}
        >
          Create Account
        </button>

        <p className="text-center text-sm text-slate-500 pb-2">
          Already have an account?{' '}
          <button type="button" onClick={onGoToLogin} className="text-blue-600 font-bold hover:underline">
            Log In
          </button>
        </p>
      </form>
    </div>
  );
};
