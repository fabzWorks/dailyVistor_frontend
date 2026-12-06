'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, User, Mail, Lock, Eye, EyeOff, Phone, Loader2, Plus, X, Clock, Save, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { saveProviderProducts } from '@/services/communityService';
import SignupLocationPicker from '@/components/auth/SignupLocationPicker';
import { getFullProfile, saveProfile, saveShifts, shiftsToDrafts } from '@/services/profileService';

/**
 * EDIT PROFILE - used by BOTH the resident and the visitor profile.
 * Everything that was asked at sign-up can be changed here:
 *   name, email, phone, gender, (new) password and the home LOCATION (map).
 * Visitors can also change their service radius and their shifts (name, time and the DAYS they work).
 */

const GENDERS = ['Male', 'Female', 'Other'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const inputCls =
  'w-full py-3 pl-10 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 placeholder:text-slate-300 transition-all';

function SectionLabel({ children, bar }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <div className={`h-4 w-1 rounded-full ${bar}`} />
      <span className="text-xs font-bold uppercase tracking-wide text-slate-600">{children}</span>
    </div>
  );
}

export const EditProfile = ({ userId, theme, onClose, onSaved }) => {
  const t =
    theme === 'teal'
      ? {
          head: 'from-teal-600 to-teal-800',
          btn: 'bg-teal-600 hover:bg-teal-700',
          bar: 'bg-teal-500',
          on: 'border-teal-600 bg-teal-600 text-white',
          off: 'hover:border-teal-300',
        }
      : {
          head: 'from-blue-600 to-blue-800',
          btn: 'bg-blue-600 hover:bg-blue-700',
          bar: 'bg-blue-500',
          on: 'border-blue-600 bg-blue-600 text-white',
          off: 'hover:border-blue-300',
        };

  const [original, setOriginal] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [contact, setContact] = useState('');
  const [gender, setGender] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [location, setLocation] = useState(null);
  const [radius, setRadius] = useState('5');
  const [shifts, setShifts] = useState([]);
  // products of the provider's OWN service: on/off + his price
  const [products, setProducts] = useState([]);

  // Load the current profile and fill the form
  useEffect(() => {
    let cancelled = false;
    getFullProfile(userId)
      .then((p) => {
        if (cancelled) return;
        setOriginal(p);
        setName(p.name);
        setEmail(p.email);
        setContact(p.contactNo ?? '');
        setGender(p.gender ?? '');
        if (p.address) {
          setLocation({
            latitude: p.address.latitude,
            longitude: p.address.longitude,
            address: p.address.addressLine || p.address.area || '',
            city: p.address.city ?? '',
            area: p.address.area ?? '',
            province: p.address.province ?? '',
            country: p.address.country ?? 'Pakistan',
          });
        }
        if (p.provider) {
          setRadius(String(p.provider.serviceRadiusKm));
          setShifts(shiftsToDrafts(p.shifts));
          setProducts(
            (p.products ?? []).map((x) => ({
              name: x.productName,
              unit: x.unit,
              offered: !!x.offered,
              price: x.price != null ? String(x.price) : '',
            })),
          );
        }
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : 'Profile load nahi hua');
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const isProvider = original?.role === 'PROVIDER' && !!original.provider;

  // ── shifts ──
  const patchShift = (key, p) => setShifts((prev) => prev.map((s) => (s.key === key ? { ...s, ...p } : s)));
  const toggleDay = (key, day) =>
    setShifts((prev) =>
      prev.map((s) => {
        if (s.key !== key) return s;
        const days = s.days.includes(day) ? s.days.filter((d) => d !== day) : [...s.days, day];
        return { ...s, days: DAYS.filter((d) => days.includes(d)) };
      }),
    );
  const addShift = () =>
    setShifts((prev) => [...prev, { key: `new-${Date.now()}`, label: '', from: '07:00', to: '08:00', days: [...DAYS] }]);
  const removeShift = (key) => setShifts((prev) => prev.filter((s) => s.key !== key));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!original) return;
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      toast.error('Enter a valid email');
      return;
    }
    if (password && password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (password && password !== confirm) {
      toast.error('Passwords do not match');
      return;
    }
    if (!location) {
      toast.error('Select your location on the map');
      return;
    }
    if (isProvider) {
      const r = Number(radius);
      if (!Number.isInteger(r) || r < 1 || r > 500) {
        toast.error('Enter a whole number between 1 and 500 km for the service radius');
        return;
      }
      if (shifts.length === 0) {
        toast.error('Keep at least one shift');
        return;
      }
      if (shifts.some((s) => !s.label.trim())) {
        toast.error('Add a name for every shift');
        return;
      }
      if (shifts.some((s) => s.days.length === 0)) {
        toast.error('Select at least one service day for every shift');
        return;
      }
      if (!products.some((x) => x.offered)) {
        toast.error('Select at least one product you sell');
        return;
      }
      if (products.some((x) => x.offered && !(Number(x.price) >= 0 && x.price !== ''))) {
        toast.error('Enter a price for every product you sell');
        return;
      }
    }

    setSaving(true);
    try {
      await saveProfile(userId, {
        name,
        email,
        gender: gender || undefined,
        contactNo: contact,
        password: password || undefined,
        location,
        serviceRadiusKm: isProvider ? Number(radius) : undefined,
      });
      if (isProvider && original.provider) {
        await saveShifts(original.provider.providerId, original.shifts, shifts);
        await saveProviderProducts(
          original.provider.providerId,
          products.filter((x) => x.offered).map((x) => ({ productName: x.name, price: Number(x.price) })),
        );
      }
      const fresh = await getFullProfile(userId);
      toast.success('Profile updated');
      onSaved(fresh);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-50">
      {/* Header */}
      <div className={`flex flex-shrink-0 items-center gap-3 bg-gradient-to-br ${t.head} px-4 pb-4 pt-8`}>
        <button onClick={onClose} className="rounded-full bg-white/15 p-2 text-white transition-colors hover:bg-white/25">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-lg font-bold text-white">Edit Profile</h1>
          <p className="text-xs text-white/70">Change your details and location</p>
        </div>
      </div>

      {!original && !loadError && (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      )}
      {loadError && <p className="m-5 rounded-xl bg-red-50 p-4 text-sm text-red-600">{loadError}</p>}

      {original && (
        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-6 overflow-y-auto p-5 pb-6">
            {/* Personal details */}
            <section>
              <SectionLabel bar={t.bar}>Personal details</SectionLabel>
              <div className="space-y-3">
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input className={inputCls} placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input type="email" className={inputCls} placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    className={inputCls}
                    placeholder="Phone number"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                  />
                </div>
                <div>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Gender</p>
                  <div className="grid grid-cols-3 gap-2">
                    {GENDERS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className={`rounded-xl border-2 py-2.5 text-xs font-bold transition-all ${gender === g ? t.on : `border-slate-200 bg-white text-slate-500 ${t.off}`}`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Password */}
            <section>
              <SectionLabel bar={t.bar}>Change password (optional)</SectionLabel>
              <div className="space-y-3">
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    className={`${inputCls} pr-10`}
                    placeholder="New password (leave empty to keep the old one)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {password && (
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPw ? 'text' : 'password'}
                      className={inputCls}
                      placeholder="Confirm new password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Location */}
            <section>
              <SectionLabel bar={t.bar}>Location</SectionLabel>
              <div className="mb-2 flex items-start gap-2 rounded-xl bg-white p-3 text-xs text-slate-600 ring-1 ring-slate-100">
                <MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
                <span>
                  {location
                    ? [location.address, location.area, location.city]
                        .filter(Boolean)
                        .filter((p, i, a) => a.indexOf(p) === i)
                        .join(', ') || 'Location selected'
                    : 'No location saved yet'}
                </span>
              </div>
              <SignupLocationPicker value={location} onChange={setLocation} />
            </section>

            {/* Visitor only */}
            {isProvider && original.provider && (
              <>
                <section>
                  <SectionLabel bar={t.bar}>Service radius</SectionLabel>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Radius (km)</p>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    className={`${inputCls} pl-3`}
                    value={radius}
                    onChange={(e) => setRadius(e.target.value)}
                  />
                </section>

                <section>
                  <SectionLabel bar={t.bar}>Products &amp; prices</SectionLabel>
                  <p className="mb-2 text-xs text-slate-400">Residents only find you for the products you switch on here.</p>
                  <div className="space-y-2">
                    {products.map((pr) => (
                      <div key={pr.name} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                        <input
                          type="checkbox"
                          checked={pr.offered}
                          onChange={(e) =>
                            setProducts((prev) => prev.map((x) => (x.name === pr.name ? { ...x, offered: e.target.checked } : x)))
                          }
                        />
                        <span className="flex-1 text-sm font-semibold text-slate-700">{pr.name}</span>
                        <span className="text-xs text-slate-400">Rs.</span>
                        <input
                          type="number"
                          min={0}
                          disabled={!pr.offered}
                          value={pr.price}
                          placeholder="0"
                          onChange={(e) =>
                            setProducts((prev) => prev.map((x) => (x.name === pr.name ? { ...x, price: e.target.value } : x)))
                          }
                          className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-right text-xs font-semibold disabled:opacity-40"
                        />
                        <span className="text-[10px] text-slate-400">/ {pr.unit}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  <SectionLabel bar={t.bar}>Shifts &amp; service days</SectionLabel>
                  <div className="space-y-3">
                    {shifts.map((s) => (
                      <div key={s.key} className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-sm">
                        <div className="mb-2.5 flex items-center gap-2">
                          <input
                            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
                            placeholder="Shift name (e.g. Morning Route)"
                            value={s.label}
                            onChange={(e) => patchShift(s.key, { label: e.target.value })}
                          />
                          {shifts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeShift(s.key)}
                              className="rounded-lg bg-red-50 p-2 text-red-500 hover:bg-red-100"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                        <div className="mb-3 flex items-center gap-2">
                          <Clock className="h-4 w-4 flex-shrink-0 text-slate-400" />
                          <input
                            type="time"
                            value={s.from}
                            onChange={(e) => patchShift(s.key, { from: e.target.value })}
                            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                          />
                          <span className="text-xs text-slate-400">to</span>
                          <input
                            type="time"
                            value={s.to}
                            onChange={(e) => patchShift(s.key, { to: e.target.value })}
                            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="grid grid-cols-7 gap-1.5">
                          {DAYS.map((day) => {
                            const on = s.days.includes(day);
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => toggleDay(s.key, day)}
                                className={`rounded-lg border-2 py-1.5 text-[11px] font-bold transition-all ${on ? t.on : `border-slate-200 bg-white text-slate-500 ${t.off}`}`}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>
                        {s.days.length === 0 && <p className="mt-1 text-[10px] font-semibold text-red-500">Select at least one day.</p>}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addShift}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-300 py-2.5 text-xs font-semibold text-slate-500 hover:border-slate-400"
                    >
                      <Plus className="h-4 w-4" /> Add shift
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>

          {/* Save bar */}
          <div className="flex-shrink-0 border-t border-slate-100 bg-white p-4 shadow-lg">
            <button
              type="submit"
              disabled={saving}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white transition-colors disabled:opacity-60 ${t.btn}`}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
