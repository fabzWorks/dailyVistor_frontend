import { projectDateKey } from '@/lib/projectClock';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import { ArrowLeft, Calendar, Clock, Plus, X, Minus, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '@/global/components';
import {
  BookingSummary,
  SERVICE_OPTIONS,
  MILK_PRODUCTS,
  NEWSPAPERS,
  WEEKDAYS,
  requestGroups,
  serviceLabel,
} from './BookingSummary';
import { ProviderPicker, providerCards } from './VisitorList';
import './RequestService.css';

export function RequestService({ initialService, onClose, sessionUser }) {
  const [step, setStep] = useState('details');
  const [selectedVisitor, setSelectedVisitor] = useState(null);

  const initialOption = SERVICE_OPTIONS.find((option) => option.label === initialService);
  const [service, setService] = useState(initialOption?.id || '');
  const [orderMode, setOrderMode] = useState('monthly');
  const [pickedStartDate, setStartDate] = useState(null);
  const startDate = pickedStartDate ?? projectDateKey();
  const [groups, setGroups] = useState(() => [newGroup()]);
  const [notes, setNotes] = useState('');
  const [formSnapshot, setFormSnapshot] = useState(null);
  const [matchedVisitors, setMatchedVisitors] = useState([]);
  const [residentLocation, setResidentLocation] = useState(null);
  const [searchingProviders, setSearchingProviders] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);

  useEffect(() => {
    if (step !== 'confirm') return;
    const timer = window.setTimeout(onClose, 2200);
    return () => window.clearTimeout(timer);
  }, [step, onClose]);

  const updateGroup = (id, patch) => setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));

  const removeGroup = (id) => setGroups((prev) => prev.filter((g) => g.id !== id));
  const addGroup = () => setGroups((prev) => [...prev, newGroup()]);

  async function findMatchingProviders() {
    const error = bookingError(service, orderMode === 'daily' ? [{ ...groups[0], days: ['Today'] }] : groups);
    if (error) {
      toast.error(error);
      return;
    }
    const todayShort = new Date(`${projectDateKey()}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
    const requestGroupsForSearch = orderMode === 'daily'
      ? [{ ...groups[0], days: [todayShort] }]
      : groups;
    setFormSnapshot({ service, startDate: orderMode === 'daily' ? projectDateKey() : startDate, groups: requestGroupsForSearch, notes, mode: orderMode });
    if (!sessionUser?.userId) {
      toast.error('Please login again. Resident session is missing.');
      return;
    }
    setSearchingProviders(true);
    try {
      const deliveryGroups = requestGroups(service, requestGroupsForSearch);
      const serviceType = serviceLabel(service);
      const matchesByGroup = await Promise.all(deliveryGroups.map(async (group) => {
        const { providers } = await axios.post('/serviceprovider/find-provider', {
          residentId: sessionUser.userId,
          startDate: orderMode === 'daily' ? projectDateKey() : startDate,
          serviceType,
          selectedDays: group.days,
          fromTime: group.from,
          toTime: group.to,
          radiusKm: 10,
          selectedProducts: group.items.map((item) => item.productName),
        });
        return new Map(providers.map((provider) => [provider.providerId, provider]));
      }));
      const firstGroup = matchesByGroup[0];
      const matchingProviders = [...(firstGroup?.values() ?? [])].filter((provider) =>
        matchesByGroup.every((group) => group.has(provider.providerId)));
      const result = await Promise.all(matchingProviders.map(async (provider) => ({
        ...provider,
        priceList: await axios.get(`/catalog/providers/${provider.providerId}/prices`),
      })));
      const addresses = await axios.get(`/address/user/${sessionUser.userId}`);
      const residentAddress = Array.isArray(addresses) ? addresses[0] : null;
      setResidentLocation(residentAddress ? {
        lat: Number(residentAddress.latitude),
        lng: Number(residentAddress.longitude),
      } : null);
      const mapped = providerCards(result, deliveryGroups, serviceType);
      setMatchedVisitors(mapped);
      if (!mapped.length) toast.info('No nearby provider has availability during the requested hours on each selected day and offers the selected products.');
      setStep('visitors');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not find providers');
    } finally {
      setSearchingProviders(false);
    }
  }

  const selectedProvider = matchedVisitors.find((provider) => provider.id === selectedVisitor);

  async function sendBooking() {
    if (sendingRequest || !selectedProvider || !formSnapshot || !sessionUser?.userId) return;
    setSendingRequest(true);
    try {
      const bookingGroups = requestGroups(formSnapshot.service, formSnapshot.groups);
      if (formSnapshot.mode === 'daily') {
        const saved = await axios.post('/servicerequest/one-time', {
          residentId: sessionUser.userId,
          providerId: Number(selectedProvider.id),
          serviceType: serviceLabel(formSnapshot.service),
          fromTime: bookingGroups[0]?.from,
          toTime: bookingGroups[0]?.to,
          items: bookingGroups[0]?.items ?? [],
          notes: formSnapshot.notes.trim(),
        });
        toast.success(`Today's ${serviceLabel(formSnapshot.service)} order sent. Total Rs. ${Number(saved?.totalAmount ?? 0).toLocaleString('en-PK')}; pay cash when delivered.`);
        setStep('confirm');
        return;
      }
      const products = bookingGroups.map((group) =>
        group.items.map((item) => `${item.productName} (${item.quantity})`).join(', '),
      ).join(' | ');
      const schedule = bookingGroups.map((group, index) =>
        `Group ${index + 1}: ${group.days.join(',')} [${group.from}-${group.to}]`,
      ).join('; ');
      const note = formSnapshot.notes.trim();
      const details = [products, bookingGroups.length > 1 ? schedule : '', note ? `Note: ${note}` : '']
        .filter(Boolean).join(' • ');
      if (details.length > 500) throw new Error('The requested schedule and notes must be 500 characters or fewer.');
      const saved = await axios.post('/servicerequest/create', {
        residentId: sessionUser.userId,
        providerId: Number(selectedProvider.id),
        serviceType: serviceLabel(formSnapshot.service),
        startDate: formSnapshot.startDate,
        selectedDays: [...new Set(bookingGroups.flatMap((group) => group.days))],
        fromTime: bookingGroups.map((group) => group.from).sort()[0],
        toTime: bookingGroups.map((group) => group.to).sort().at(-1),
        notes: details,
        billingCycle: formSnapshot.mode.toUpperCase(),
      });
      toast.success(saved?.message || 'Service request saved to database');
      setStep('confirm');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save service request');
    } finally {
      setSendingRequest(false);
    }
  }

  let content;
  if (step === 'confirm') {
    content = <RequestSent onClose={onClose} mode={formSnapshot?.mode} />;
  } else if (step === 'summary') {
    content = (
      <BookingSummary
        selectedProvider={selectedProvider}
        formSnapshot={formSnapshot}
        setStep={setStep}
        onConfirm={sendBooking}
        sendingRequest={sendingRequest}
        mode={orderMode}
      />
    );
  } else if (step === 'visitors') {
    content = (
      <ProviderPicker
        matchedVisitors={matchedVisitors}
        searchingProviders={searchingProviders}
        selectedVisitor={selectedVisitor}
        setSelectedVisitor={setSelectedVisitor}
        residentLocation={residentLocation}
        setStep={setStep}
      />
    );
  } else {
    content = (
      <RequestDetails
        onClose={onClose}
        service={service}
        setService={setService}
        mode={orderMode}
        setMode={setOrderMode}
        setGroups={setGroups}
        startDate={startDate}
        setStartDate={setStartDate}
        groups={groups}
        updateGroup={updateGroup}
        removeGroup={removeGroup}
        addGroup={addGroup}
        notes={notes}
        setNotes={setNotes}
        handleDetailsNext={findMatchingProviders}
      />
    );
  }

  return <div className="request-service">{content}</div>;
}

function RequestDetails({
  onClose, service, setService, mode, setMode, setGroups, startDate, setStartDate, groups,
  updateGroup, removeGroup, addGroup, notes, setNotes, handleDetailsNext,
}) {
  return (
    <div className="request-details-column">
      <div className="request-details-panel">
        <div className="request-details-row">
          <button onClick={onClose} className="request-details-button">
            <ArrowLeft className="request-details-size-arrowleft" />
          </button>
          <div>
            <h1 className="request-details-new-subscription-title">{mode === 'daily' ? "Today's service order" : 'New Service Plan'}</h1>
            <p className="request-details-configure-your-service-schedule-text">{mode === 'daily' ? 'Choose items for today. Pay cash after delivery.' : 'Choose monthly or weekly service and configure its schedule.'}</p>
          </div>
        </div>
      </div>

      <div className="request-details-panel-2">
        <SettingsCard title="Order type">
          <div className="request-details-grid">
            <button type="button" onClick={() => setMode('monthly')} className={`request-details-button-2 ${mode === 'monthly' ? 'request-details-button-3' : 'request-details-button-4'}`}>Monthly</button>
            <button type="button" onClick={() => setMode('weekly')} className={`request-details-button-2 ${mode === 'weekly' ? 'request-details-button-3' : 'request-details-button-4'}`}>Weekly</button>
            <button type="button" onClick={() => { setMode('daily'); setStartDate(projectDateKey()); }} className={`request-details-button-2 ${mode === 'daily' ? 'request-details-button-3' : 'request-details-button-4'}`}>Today only</button>
          </div>
        </SettingsCard>
        <SettingsCard title="Service Type *">
          <div className="request-details-grid">
            {SERVICE_OPTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setService(s.id);
                  setGroups([newGroup()]);
                }}
                className={`request-details-button-2 ${service === s.id ? 'request-details-button-3' : 'request-details-button-4'}`}
              >
                <span className="request-details-label">{s.icon}</span>
                <span
                  className={`request-details-label-2 ${service === s.id ? 'request-details-label-3' : 'request-details-label-4'}`}
                >
                  {s.label}
                </span>
                <div
                  className={`request-details-row-2 ${service === s.id ? 'request-details-panel-3' : 'request-details-panel-4'}`}
                >
                  {service === s.id && <div className="request-details-panel-5" />}
                </div>
              </button>
            ))}
          </div>
        </SettingsCard>
        {mode !== 'daily' && <SettingsCard title="Start Date">
          <div className="request-details-panel-6">
            <Calendar className="request-details-size-calendar" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="request-details-date-field"
            />
          </div>
        </SettingsCard>}

        <div className="request-details-panel-7">
          <div className="request-details-row-3">
            <div className="request-details-panel-8" />
            <p className="request-details-schedule-groups-text">Schedule Groups</p>
            <span className="request-details-group-label">
              {groups.length} group{groups.length !== 1 ? 's' : ''}
            </span>
          </div>
          {mode !== 'daily' && <p className="request-details-text">Choose the days and time for recurring deliveries. Add another group for a different schedule.</p>}

          <AnimatePresence mode="popLayout">
            {groups.map((group, i) => (
              <GroupCard
                key={group.id}
                group={group}
                index={i}
                total={mode === 'daily' ? 1 : groups.length}
                service={service}
                oneTime={mode === 'daily'}
                onChange={(patch) => updateGroup(group.id, patch)}
                onRemove={() => removeGroup(group.id)}
              />
            ))}
          </AnimatePresence>

          {mode !== 'daily' && <motion.button
            layout
            type="button"
            onClick={addGroup}
            className="request-details-button-5"
          >
            <Plus className="request-details-size-plus" />
            Add Another Day Group
          </motion.button>}
        </div>

        <SettingsCard title="Additional Notes">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any specific requirements…"
            className="request-details-textarea"
          />
        </SettingsCard>
      </div>

      <div className="request-details-panel-9">
        <Button onClick={handleDetailsNext} className="request-details-size-find-providers-button">
          Find Providers
        </Button>
      </div>
    </div>
  );
}

function GroupCard({ group, index, total, service, oneTime = false, onChange, onRemove }) {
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
      className="request-details-panel-10"
    >
      <div className="request-details-row-4">
        <div className="request-details-row-5">
          <div className="request-details-row-6">
            <span className="request-details-label-5">{index + 1}</span>
          </div>
          <span className="request-details-label-6">{oneTime ? 'Today only' : group.days.length > 0 ? group.days.join(', ') : 'Select days below'}</span>
        </div>
        {total > 1 && (
          <button
            type="button"
            onClick={onRemove}
            className="request-details-button-6"
          >
            <X className="request-details-size-x" />
          </button>
        )}
      </div>

      <div className="request-details-panel-11">
        {!oneTime && <div>
          <p className="request-details-select-days-text">Select Days *</p>
          <div className="request-details-row-7">
            {WEEKDAYS.map((d) => {
              const on = group.days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={`request-details-button-7 ${on ? 'request-details-button-on' : 'request-details-button-not-on'}`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>}

        <div>
          <p className="request-details-time-slot-text">
            <Clock className="request-details-size-clock" /> Time Slot
          </p>
          <div className="request-details-row-5">
            <input
              type="time"
              value={group.from}
              onChange={(e) => onChange({ from: e.target.value })}
              className="request-details-time-field"
            />
            <span className="request-details-to-label">to</span>
            <input
              type="time"
              value={group.to}
              onChange={(e) => onChange({ to: e.target.value })}
              className="request-details-time-field"
            />
          </div>
        </div>

        {service === 'milkman' && (
          <div className="request-details-panel-7">
            <div>
              <p className="request-details-select-days-text">Milk Products *</p>
              <ProductChips products={MILK_PRODUCTS} selectedIds={group.milkProducts} onToggle={toggleMilk} />
            </div>
            <ProductQuantities
              products={MILK_PRODUCTS.filter((product) => group.milkProducts.includes(product.id))}
              quantities={group.productQtys}
              onChange={patchQty}
            />
          </div>
        )}

        {service === 'newspaper' && (
          <div>
            <p className="request-details-select-days-text">Newspapers *</p>
            <div className="request-details-row-8">
              {NEWSPAPERS.map((n) => {
                const on = group.papers.includes(n.id);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => togglePaper(n.id)}
                    className={`request-details-button-8 ${on ? 'request-details-button-on-2' : 'request-details-button-not-on-2'}`}
                  >
                    📰 {n.label}
                    <span
                      className={`request-details-label-7 ${on ? 'request-details-label-on' : 'request-details-label-not-on'}`}
                    >
                      {n.lang}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {service === 'garbage' && (
          <div>
            <p className="request-details-select-days-text">Estimated Garbage</p>
            <div className="request-details-row-9">
              <span className="request-details-label-8">🗑️</span>
              <span className="request-details-weight-approx-label">Weight (approx.)</span>
              <Stepper value={group.garbageKg} step={0.5} unit="kg" min={0.5} onChange={(kg) => onChange({ garbageKg: kg })} />
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function SettingsCard({ title, children }) {
  return (
    <div className="request-details-panel-12">
      <div className="request-details-row-5">
        <div className="request-details-panel-8" />
        <p className="request-details-schedule-groups-text">{title}</p>
      </div>
      {children}
    </div>
  );
}

function Stepper({ value, step, min = 0, max = Infinity, unit, onChange, label = 'item', disabled = false, editable = false }) {
  const quantity = Number(value);
  return (
    <div className="service-product-picker-row">
      <button
        type="button"
        aria-label={`Decrease ${label} quantity`}
        disabled={disabled}
        onClick={() => onChange(Math.max(min, Math.round((quantity - step) * 100) / 100))}
        className="service-product-picker-button"
      >
        <Minus className="service-product-picker-size-minus" />
      </button>
      {editable ? (
        <label className="service-product-picker-label">
          <input
            type="number"
            inputMode="decimal"
            aria-label={`${label} quantity in ${unit}`}
            min={0}
            max={Number.isFinite(max) ? max : undefined}
            step="any"
            value={value}
            required
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            className="service-product-picker-number-field"
          />
          <span className="service-product-picker-label-2">{unit}</span>
        </label>
      ) : (
        <span className="service-product-picker-label-3">
          {value}{unit}
        </span>
      )}
      <button
        type="button"
        aria-label={`Increase ${label} quantity`}
        disabled={disabled || quantity >= max}
        onClick={() => onChange(Math.min(max, Math.round((quantity + step) * 100) / 100))}
        className="service-product-picker-button-2"
      >
        <Plus className="service-product-picker-size-plus" />
      </button>
    </div>
  );
}

function ProductChips({ products, selectedIds, onToggle, disabled }) {
  return (
    <div className="service-product-picker-row-2">
      {products.map((product) => {
        const selected = selectedIds.includes(product.id);
        return (
          <button
            key={product.id}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onToggle(product.id)}
            className={`service-product-picker-button-3 ${selected ? 'service-product-picker-button-selected' : 'service-product-picker-button-not-selected'}`}
          >
            <span aria-hidden="true">{product.icon}</span> {product.label}
          </button>
        );
      })}
    </div>
  );
}

function ProductQuantities({ products, quantities, onChange, priceLabel, disabled, max, editable }) {
  return (
    <AnimatePresence>
      {products.length > 0 && (
        <motion.div
          key="qtys"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="service-product-picker-panel"
        >
          <p className="service-product-picker-quantities-text">Quantities</p>
          <div className="service-product-picker-panel-2">
            {products.map((product) => {
              const value = quantities[product.id] ?? product.def;
              return (
                <div key={product.id} className="service-product-picker-row-3">
                  <span aria-hidden="true" className="service-product-picker-label-4">{product.icon}</span>
                  <div className="service-product-picker-panel-3">
                    <p className="service-product-picker-text">{product.label}</p>
                    {priceLabel && <p className="service-product-picker-text-2">{priceLabel(product)}</p>}
                  </div>
                  <Stepper
                    value={value}
                    step={product.step}
                    unit={product.unit}
                    min={Math.min(Number(value) || product.step, product.step)}
                    max={max}
                    label={product.label}
                    disabled={disabled}
                    editable={editable}
                    onChange={(quantity) => onChange(product.id, quantity)}
                  />
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function RequestSent({ onClose, mode = 'monthly' }) {
  return (
    <div className="request-sent-column">
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="request-sent-row"
      >
        <CheckCircle2 className="request-sent-size-checkcircle2" />
      </motion.div>
      <h2 className="request-sent-request-sent-heading">{mode === 'daily' ? 'Order sent!' : 'Request Sent!'}</h2>
      <p className="request-sent-text">
        {mode === 'daily' ? 'The provider will respond to your order. Pay cash when the service is delivered.' : 'Your service plan request has been sent. You will be notified when the provider accepts.'}
      </p>
      <Button onClick={onClose} className="request-sent-size-back-to-home-button">
        Back to Home
      </Button>
    </div>
  );
}

function bookingError(service, groups) {
  if (!service) return 'Please select a service type';
  if (!groups.some((group) => group.days.length)) return 'Select at least one day in a group';

  for (let index = 0; index < groups.length; index += 1) {
    const group = groups[index];
    if (!group.days.length) continue;
    if (service === 'milkman' && !group.milkProducts.length) {
      return `Select at least one milk product in group ${index + 1}`;
    }
    if (service === 'newspaper' && !group.papers.length) {
      return `Select at least one newspaper in group ${index + 1}`;
    }
  }
  return null;
}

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
