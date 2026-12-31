'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, User, Mail, Lock, Eye, EyeOff, Phone, Loader2, Plus, X, Clock, Save, MapPin } from 'lucide-react';
import { toast } from 'sonner';

import LocationPicker from '../LocationPicker/LocationPicker';

import axios from '../../../lib/axios';
import { parseShiftDays, productPriceChanges } from '../../../lib/apiHelpers';
import './EditProfile.css';

const shiftsToDrafts = shifts => shifts.map(s => ({
  key: `shift-${s.shiftId}`,
  shiftId: s.shiftId,
  label: s.label ?? '',
  from: s.startTime.slice(0, 5),
  to: s.endTime.slice(0, 5),
  days: parseShiftDays(s.days)
}));

const GENDERS = ['Male', 'Female', 'Other'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const inputCls =
  'edit-profile-input';

// Parent props come from EditProfile (EditProfile.jsx).
function SectionLabel({ children, bar }) {
  return (
    <div className="edit-profile-row">
      <div className={`edit-profile-panel ${bar}`} />
      <span className="edit-profile-label">{children}</span>
    </div>
  );
}

// Parent props come from ResidentProfile (src/app/resident/profile/ResidentProfile.jsx), VisitorProfile (src/app/visitor/components/VisitorProfile/VisitorProfile.jsx).
export const EditProfile = ({ userId, theme, onClose, onSaved }) => {
  const t =
    theme === 'teal'
      ? {
          head: 'edit-profile-t-head',
          btn: 'edit-profile-t-btn',
          bar: 'edit-profile-t-bar',
          on: 'edit-profile-t-on',
          off: 'edit-profile-t-off',
        }
      : {
          head: 'edit-profile-t-head-2',
          btn: 'edit-profile-t-btn-2',
          bar: 'edit-profile-t-bar-2',
          on: 'edit-profile-t-on-2',
          off: 'edit-profile-t-off-2',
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
  const [products, setProducts] = useState([]);

  const loadProfile = useCallback(async () => {
    const [user, addresses] = await Promise.all([axios.get(`/user/${userId}`), axios.get(`/address/user/${userId}`)]);
    const address = addresses.reduce((latest, item) => !latest || item.addressId > latest.addressId ? item : latest, null);
    const profile = {
      ...user,
      name: user.userName,
      email: user.userEmail,
      address,
      provider: null,
      shifts: [],
      products: []
    };
    if (user.role !== 'PROVIDER') return profile;
    const provider = await axios.get(`/serviceprovider/user/${userId}`);
    const [shifts, catalog, prices] = await Promise.all([
      axios.get(`/shift/provider/${provider.providerId}`),
      axios.get('/catalog/products', { params: { serviceId: provider.serviceId } }),
      axios.get(`/catalog/providers/${provider.providerId}/prices`),
    ]);
    const currentPrices = new Map(prices.map((row) => [row.productId, row.price]));
    const products = catalog.map((product) => ({
      ...product,
      offered: currentPrices.has(product.productId),
      price: currentPrices.get(product.productId) ?? null,
    }));
    return {
      ...profile,
      provider,
      shifts,
      products
    };
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    loadProfile()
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
  }, [loadProfile]);

  const isProvider = original?.role === 'PROVIDER' && !!original.provider;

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

  function profileError() {
    if (!name.trim()) return 'Name is required';
    if (!email.trim() || !email.includes('@')) return 'Enter a valid email';
    if (password && password.length < 6) return 'Password must be at least 6 characters';
    if (password && password !== confirm) return 'Passwords do not match';
    if (!location) return 'Select your location on the map';
    if (!isProvider) return null;

    const radiusKm = Number(radius);
    if (!Number.isInteger(radiusKm) || radiusKm < 1 || radiusKm > 500) {
      return 'Enter a whole number between 1 and 500 km for the service radius';
    }
    if (!shifts.length) return 'Keep at least one shift';
    if (shifts.some((shift) => !shift.label.trim())) return 'Add a name for every shift';
    if (shifts.some((shift) => !shift.days.length)) return 'Select at least one service day for every shift';

    const offeredProducts = products.filter((product) => product.offered);
    if (!offeredProducts.length) return 'Select at least one product you sell';
    if (offeredProducts.some((product) => !(Number(product.price) >= 0 && product.price !== ''))) {
      return 'Enter a price for every product you sell';
    }
    return null;
  }

  async function saveChanges(event) {
    event.preventDefault();
    if (!original) return;
    const error = profileError();
    if (error) {
      toast.error(error);
      return;
    }

    setSaving(true);
    try {
      const params = { userName: name.trim(), userEmail: email.trim(), contactNo: contact.trim() };
      if (gender) params.gender = gender;
      if (location) {
        params.latitude = location.latitude;
        params.longitude = location.longitude;
        params.addressLine = location.address;
        params.city = location.city;
        params.area = location.area;
        params.province = location.province;
        params.country = location.country;
      }
      if (isProvider) params.serviceRadiusKm = Number(radius);
      await axios.put(`/user/${userId}/profile`, password ? { newPassword: password } : undefined, { params });

      if (isProvider) {
        const providerId = original.provider.providerId;
        for (const shift of original.shifts) {
          if (!shifts.some((draft) => draft.shiftId === shift.shiftId)) {
            await axios.delete(`/shift/${shift.shiftId}`);
          }
        }
        for (const shift of shifts) {
          const entry = {
            providerId,
            startTime: shift.from,
            endTime: shift.to,
            days: shift.days.join(','),
            label: shift.label.trim(),
          };
          if (shift.shiftId) await axios.put(`/shift/${shift.shiftId}`, entry);
          else await axios.post('/shift', entry);
        }

        const provider = await axios.get(`/serviceprovider/${providerId}`);
        const priceUrl = `/catalog/providers/${providerId}/prices`;
        const [catalog, prices] = await Promise.all([
          axios.get('/catalog/products', { params: { serviceId: provider.serviceId } }),
          axios.get(priceUrl),
        ]);
        const offeredProducts = products.filter((item) => item.offered)
          .map((item) => ({ productName: item.name, price: Number(item.price) }));
        for (const { productId, price } of productPriceChanges(catalog, prices, offeredProducts)) {
          if (price === undefined) await axios.delete(`${priceUrl}/${productId}`);
          else await axios.post(priceUrl, undefined, { params: { productId, price } });
        }
      }
      const fresh = await loadProfile();
      toast.success('Profile updated');
      onSaved(fresh);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save profile');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="edit-profile-column">
      <div className={`edit-profile-row-2 ${t.head} edit-profile-panel-2`}>
        <button onClick={onClose} className="edit-profile-button">
          {/* Child props go to ArrowLeft (lucide-react). */}
          <ArrowLeft className="edit-profile-size-arrowleft" />
        </button>
        <div>
          <h1 className="edit-profile-edit-profile-title">Edit Profile</h1>
          <p className="edit-profile-change-your-details-and-location-text">Change your details and location</p>
        </div>
      </div>

      {!original && !loadError && (
        <div className="edit-profile-row-3">
          {/* Child props go to Loader2 (lucide-react). */}
          <Loader2 className="edit-profile-size-loader2" />
        </div>
      )}
      {loadError && <p className="edit-profile-text">{loadError}</p>}

      {original && (
        <form onSubmit={saveChanges} className="edit-profile-form">
          <div className="edit-profile-panel-3">
            <section>
              {/* Child props go to SectionLabel (EditProfile.jsx). */}
              <SectionLabel bar={t.bar}>Personal details</SectionLabel>
              <div className="edit-profile-panel-4">
                <div className="edit-profile-panel-5">
                  {/* Child props go to User (lucide-react). */}
                  <User className="edit-profile-size-user" />
                  <input className={inputCls} placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="edit-profile-panel-5">
                  {/* Child props go to Mail (lucide-react). */}
                  <Mail className="edit-profile-size-user" />
                  <input type="email" className={inputCls} placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="edit-profile-panel-5">
                  {/* Child props go to Phone (lucide-react). */}
                  <Phone className="edit-profile-size-user" />
                  <input
                    type="tel"
                    className={inputCls}
                    placeholder="Phone number"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                  />
                </div>
                <div>
                  <p className="edit-profile-gender-text">Gender</p>
                  <div className="edit-profile-grid">
                    {GENDERS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className={`edit-profile-button-2 ${gender === g ? t.on : `edit-profile-button-3 ${t.off}`}`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section>
              {/* Child props go to SectionLabel (EditProfile.jsx). */}
              <SectionLabel bar={t.bar}>Change password (optional)</SectionLabel>
              <div className="edit-profile-panel-4">
                <div className="edit-profile-panel-5">
                  {/* Child props go to Lock (lucide-react). */}
                  <Lock className="edit-profile-size-user" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    className={`${inputCls} edit-profile-field`}
                    placeholder="New password (leave empty to keep the old one)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="edit-profile-button-4"
                  >
                    {showPw ? /* Child props go to EyeOff (lucide-react). */ <EyeOff className="edit-profile-size-eyeoff" /> : /* Child props go to Eye (lucide-react). */ <Eye className="edit-profile-size-eyeoff" />}
                  </button>
                </div>
                {password && (
                  <div className="edit-profile-panel-5">
                    {/* Child props go to Lock (lucide-react). */}
                    <Lock className="edit-profile-size-user" />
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

            <section>
              {/* Child props go to SectionLabel (EditProfile.jsx). */}
              <SectionLabel bar={t.bar}>Location</SectionLabel>
              <div className="edit-profile-row-4">
                {/* Child props go to MapPin (lucide-react). */}
                <MapPin className="edit-profile-size-mappin" />
                <span>
                  {location
                    ? [location.address, location.area, location.city]
                        .filter(Boolean)
                        .filter((p, i, a) => a.indexOf(p) === i)
                        .join(', ') || 'Location selected'
                    : 'No location saved yet'}
                </span>
              </div>
              {/* Child props go to LocationPicker (src/global/components/LocationPicker/LocationPicker.jsx). */}
              <LocationPicker value={location} onChange={setLocation} />
            </section>

            {isProvider && original.provider && (
              <>
                <section>
                  {/* Child props go to SectionLabel (EditProfile.jsx). */}
                  <SectionLabel bar={t.bar}>Service radius</SectionLabel>
                  <p className="edit-profile-gender-text">Radius (km)</p>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    className={`${inputCls} edit-profile-number-field`}
                    value={radius}
                    onChange={(e) => setRadius(e.target.value)}
                  />
                </section>

                <section>
                  {/* Child props go to SectionLabel (EditProfile.jsx). */}
                  <SectionLabel bar={t.bar}>Products &amp; prices</SectionLabel>
                  <p className="edit-profile-text-2">Residents only find you for the products you switch on here.</p>
                  <div className="edit-profile-panel-6">
                    {products.map((pr) => (
                      <div key={pr.name} className="edit-profile-row-5">
                        <input
                          type="checkbox"
                          checked={pr.offered}
                          onChange={(e) =>
                            setProducts((prev) => prev.map((x) => (x.name === pr.name ? { ...x, offered: e.target.checked } : x)))
                          }
                        />
                        <span className="edit-profile-label-2">{pr.name}</span>
                        <span className="edit-profile-rs-label">Rs.</span>
                        <input
                          type="number"
                          min={0}
                          disabled={!pr.offered}
                          value={pr.price}
                          placeholder="0"
                          onChange={(e) =>
                            setProducts((prev) => prev.map((x) => (x.name === pr.name ? { ...x, price: e.target.value } : x)))
                          }
                          className="edit-profile-number-field-2"
                        />
                        <span className="edit-profile-label-3">/ {pr.unit}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  {/* Child props go to SectionLabel (EditProfile.jsx). */}
                  <SectionLabel bar={t.bar}>Shifts &amp; service days</SectionLabel>
                  <div className="edit-profile-panel-4">
                    {shifts.map((s) => (
                      <div key={s.key} className="edit-profile-panel-7">
                        <div className="edit-profile-row-6">
                          <input
                            className="edit-profile-field-2"
                            placeholder="Shift name (e.g. Morning Route)"
                            value={s.label}
                            onChange={(e) => patchShift(s.key, { label: e.target.value })}
                          />
                          {shifts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeShift(s.key)}
                              className="edit-profile-button-5"
                            >
                              {/* Child props go to X (lucide-react). */}
                              <X className="edit-profile-size-eyeoff" />
                            </button>
                          )}
                        </div>
                        <div className="edit-profile-row">
                          {/* Child props go to Clock (lucide-react). */}
                          <Clock className="edit-profile-size-clock" />
                          <input
                            type="time"
                            value={s.from}
                            onChange={(e) => patchShift(s.key, { from: e.target.value })}
                            className="edit-profile-time-field"
                          />
                          <span className="edit-profile-rs-label">to</span>
                          <input
                            type="time"
                            value={s.to}
                            onChange={(e) => patchShift(s.key, { to: e.target.value })}
                            className="edit-profile-time-field"
                          />
                        </div>
                        <div className="edit-profile-grid-2">
                          {DAYS.map((day) => {
                            const on = s.days.includes(day);
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => toggleDay(s.key, day)}
                                className={`edit-profile-button-6 ${on ? t.on : `edit-profile-button-3 ${t.off}`}`}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>
                        {s.days.length === 0 && <p className="edit-profile-select-at-least-one-day-text">Select at least one day.</p>}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addShift}
                      className="edit-profile-button-7"
                    >
                      {/* Child props go to Plus (lucide-react). */}
                      <Plus className="edit-profile-size-eyeoff" /> Add shift
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>

          <div className="edit-profile-panel-8">
            <button
              type="submit"
              disabled={saving}
              className={`edit-profile-submit-button ${t.btn}`}
            >
              {saving ? /* Child props go to Loader2 (lucide-react). */ <Loader2 className="edit-profile-size-loader2-2" /> : /* Child props go to Save (lucide-react). */ <Save className="edit-profile-size-eyeoff" />}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
