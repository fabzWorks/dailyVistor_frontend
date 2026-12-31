'use client';

import { useState } from 'react';
import { ChevronLeft, Home, Briefcase } from 'lucide-react';
import { toast } from 'sonner';

import { LocationPicker } from '@/global/components';
import { PersonalInformation } from './PersonalInformation/PersonalInformation';
import { SectionLabel } from './SignupFields/SignupFields';
import { VisitorSignupFields } from './VisitorSignupFields/VisitorSignupFields';
import { DAYS } from './signupOptions';
import axios from '../../../../lib/axios';
import { readProviderId, productPriceChanges } from '../../../../lib/apiHelpers';
import './UnifiedSignup.css';

const ROLES = [
  { id: 'resident', label: 'Resident', icon: Home },
  { id: 'visitor', label: 'Visitor', icon: Briefcase },
];

// Parent props come from LoginPage (src/app/page.jsx).
export function UnifiedSignup({ onSignedIn, onBack, onGoToLogin }) {
  const [form, setForm] = useState(emptyForm);
  const [pickedLocation, setPickedLocation] = useState(null);

  function updateForm(changes) {
    setForm((previousForm) => ({ ...previousForm, ...changes }));
  }

  const isVisitor = form.role === 'visitor';

  function chooseAddress(location) {
    setPickedLocation(location);
    updateForm({
      lat: String(location.latitude),
      lng: String(location.longitude),
      address: location.address,
      city: location.city,
      area: location.area,
      province: location.province,
      country: location.country,
      mapTapped: true,
    });
  }

  async function createAccount(event) {
    event.preventDefault();
    const error = signupError(form);
    if (error) {
      toast.error(error);
      return;
    }

    try {
      const user = await axios.post('/auth/register', {
        userName: form.name.trim(),
        userEmail: form.email.trim(),
        userPassword: form.password,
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
        serviceId: SERVICE_IDS.get(form.service),
        serviceRadiusKm: isVisitor ? Number(form.serviceRadiusKm) : undefined
      });
      let shifts = [];
      if (user.role === 'PROVIDER') {
        try {
          const provider = await axios.get(`/serviceprovider/user/${user.userId}`);
          const providerId = readProviderId(provider);
          if (!providerId) throw new Error('Provider ID backend se nahi mila.');

          await Promise.all(form.timeSlots.map((slot) => axios.post('/shift', {
            providerId,
            startTime: slot.from,
            endTime: slot.to,
            days: slot.days.join(',') || 'Mon,Tue,Wed,Thu,Fri,Sat,Sun',
            label: slot.label.trim(),
          })));

          const priceUrl = `/catalog/providers/${providerId}/prices`;
          const [catalog, prices] = await Promise.all([
            axios.get('/catalog/products', { params: { serviceId: provider.serviceId } }),
            axios.get(priceUrl),
          ]);
          for (const { productId, price } of productPriceChanges(catalog, prices, productsToSave(form))) {
            if (price === undefined) await axios.delete(`${priceUrl}/${productId}`);
            else await axios.post(priceUrl, undefined, { params: { productId, price } });
          }
        } catch (error) {
          const message = 'Account ban gaya, lekin shifts/products save nahi huay';
          toast.error(error instanceof Error ? `${message}: ${error.message}` : message);
        }

        shifts = form.timeSlots.map((slot) => ({
          id: `shift-${slot.id}`,
          label: slot.label.trim(),
          from: slot.from,
          to: slot.to,
          days: slot.days,
        }));
      }
      onSignedIn(user, shifts);
      toast.success('Account created successfully!');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Signup failed');
    }
  }

  return (
    <div className="unified-signup-panel">
      <div className="unified-signup-panel-2">
        <div className="unified-signup-row">
          <button onClick={onBack} className="unified-signup-button">
            {/* Child props go to ChevronLeft (lucide-react). */}
            <ChevronLeft className="unified-signup-size-chevronleft" />
          </button>
          <div>
            <h1 className="unified-signup-create-account-title">Create Account</h1>
            <p className="unified-signup-fill-in-your-details-to-get-started-text">Fill in your details to get started</p>
          </div>
        </div>
      </div>

      <form onSubmit={createAccount} className="unified-signup-form">
        {/* Child props go to PersonalInformation (src/app/auth/components/signup/PersonalInformation/PersonalInformation.jsx). */}
        <PersonalInformation form={form} patch={updateForm} />

        <div className="unified-signup-panel-3">
          {/* Child props go to SectionLabel (src/app/auth/components/signup/SignupFields/SignupFields.jsx). */}
          <SectionLabel>Address</SectionLabel>
          <p className="unified-signup-text">Search your address or open the full-screen map and drop a pin.</p>
          {/* Child props go to LocationPicker (src/global/components/LocationPicker/LocationPicker.jsx). */}
          <LocationPicker value={pickedLocation} onChange={chooseAddress} />
          {form.mapTapped && (
            <div className="unified-signup-grid">
              <p>Latitude: {form.lat}</p>
              <p>Longitude: {form.lng}</p>
              <p className="unified-signup-text-2">{form.address}</p>
            </div>
          )}
        </div>

        <div className="unified-signup-panel-3">
          {/* Child props go to SectionLabel (src/app/auth/components/signup/SignupFields/SignupFields.jsx). */}
          <SectionLabel>Select Role</SectionLabel>
          <div className="unified-signup-grid-2">
            {ROLES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="signup-role"
                data-role={id}
                aria-pressed={form.role === id}
                onClick={() => updateForm({ role: id })}
              >
                <span className="signup-role-icon"><Icon /* Child props go to the ROLES icon in UnifiedSignup.jsx (lucide-react). */ aria-hidden="true" /></span>
                <span className="signup-role-label">{label}</span>
                <span className="signup-role-dot" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        {/* Child props go to VisitorSignupFields (src/app/auth/components/signup/VisitorSignupFields/VisitorSignupFields.jsx). */}
        <VisitorSignupFields form={form} patch={updateForm} isVisitor={isVisitor} />

        <button
          type="submit"
          className={`unified-signup-submit-button ${isVisitor ? 'unified-signup-submit-isvisitor' : 'unified-signup-submit-not-isvisitor'}`}
        >
          Create Account
        </button>

        <p className="unified-signup-already-have-an-account-text">
          Already have an account?{' '}
          <button type="button" onClick={onGoToLogin} className="unified-signup-button-3">
            Log In
          </button>
        </p>
      </form>
    </div>
  );
}

const MILK_DB_NAMES = {
  cow: 'Cow Milk', buffalo: 'Buffalo Milk', goat: 'Goat Milk', camel: 'Camel Milk', cheese: 'Cheese', yogurt: 'Yogurt',
  cowGhee: 'Cow Ghee', buffaloGhee: 'Buffalo Ghee', camelGhee: 'Camel Ghee', goatGhee: 'Goat Ghee',
};
const NEWSPAPER_DB_NAMES = { dawn: 'Dawn', thenews: 'The News', jang: 'Jang', express: 'Express', tribune: 'Tribune', geo: 'Geo' };
const SERVICE_IDS = new Map([['milkman', 1], ['garbage', 2], ['newspaper', 3]]);

function productsToSave(form) {
  if (form.service === 'milkman') {
    return form.milkProducts.map((id) => ({ productName: MILK_DB_NAMES[id] ?? id, price: Number(form.productPrices[id]) || 0 }));
  }
  if (form.service === 'newspaper') {
    return form.newspaperTypes.map((id) => ({ productName: NEWSPAPER_DB_NAMES[id] ?? id, price: Number(form.newspaperPrice) || 0 }));
  }
  const garbageNames = { collection: 'Garbage Collection', recyclable: 'Recyclable Waste', bulk: 'Bulk Waste' };
  return form.garbageProducts.map((id) => ({
    productName: garbageNames[id] ?? id,
    price: Number(form.garbagePrices[id]) || 0,
  }));
}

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
  garbageProducts: [],
  garbagePrices: {},
  timeSlots: [{ id: Date.now(), label: 'Morning Route', from: '06:00', to: '07:00', days: [...DAYS] }],
  serviceRadiusKm: '5',
});

function signupError(form) {
  const isVisitor = form.role === 'visitor';
  if (!form.name.trim() || !form.email.trim() || !form.password) {
    return 'Fill in all required fields';
  }
  if (form.password !== form.confirmPassword) {
    return 'Passwords do not match';
  }
  if (!form.mapTapped) {
    return 'Select your address on the map';
  }
  if (!form.role) {
    return 'Please select your role';
  }
  if (isVisitor) {
    const radius = Number(form.serviceRadiusKm);
    if (!Number.isInteger(radius) || radius < 1 || radius > 500) {
      return 'Enter a whole number between 1 and 500 km for the service radius';
    }
    if (!form.service) {
      return 'Please select a service';
    }
    if (form.service === 'milkman' && !form.milkProducts.length) {
      return 'Select at least one milk product';
    }
    if (form.service === 'milkman' && form.milkProducts.some((id) => !(Number(form.productPrices[id]) > 0))) {
      return 'Set a price for every product you sell';
    }
    if (form.service === 'newspaper' && !form.newspaperTypes.length) {
      return 'Select at least one newspaper';
    }
    if (form.service === 'newspaper' && !(Number(form.newspaperPrice) > 0)) {
      return 'Set the price per newspaper';
    }
    if (form.service === 'garbage' && !form.garbageProducts.length) {
      return 'Select at least one garbage service';
    }
    if (form.service === 'garbage' && form.garbageProducts.some((id) => !(Number(form.garbagePrices[id]) > 0))) {
      return 'Set a price for every garbage service';
    }
    if (!form.timeSlots.length || form.timeSlots.some((slot) => !slot.label.trim())) {
      return 'Add a name for every shift';
    }
    if (form.timeSlots.some((slot) => slot.days.length === 0)) {
      return 'Select at least one service day for every shift';
    }
  }
  return null;
}
