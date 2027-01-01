import { projectDateKey } from '@/lib/projectClock';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import { requestId } from '@/lib/requestId';
import { expandDays } from '@/lib/communityMappers';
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
} from './RequestSummary';
import { ProviderPicker, providerCards } from './ProviderList';
import './RequestService.css';

const bookableAdTypes = ['SIMPLE_AD', 'TOP_RATED_VISITOR'];

// Parent props come from ResidentApp (src/app/resident/page.jsx).
export function RequestService({ initialService, onClose, onRequestSent, sessionUser, recommendedVisitor = null }) {
  const recommendationSeed = recommendedVisitor ? makeRecommendedBooking(recommendedVisitor) : null;
  const advertisedBooking = bookableAdTypes.includes(recommendedVisitor?.advertisementType);
  const [step, setStep] = useState(recommendationSeed ? 'summary' : 'details');
  const [selectedVisitor, setSelectedVisitor] = useState(recommendationSeed?.provider.id ?? null);

  const initialOption = SERVICE_OPTIONS.find((option) => option.label === initialService);
  const [service, setService] = useState(recommendationSeed?.service || initialOption?.id || '');
  const [pickedStartDate, setStartDate] = useState(recommendationSeed?.formSnapshot.startDate ?? null);
  const startDate = pickedStartDate ?? projectDateKey();
  const [groups, setGroups] = useState(() => recommendationSeed?.formSnapshot.groups ?? [newGroup()]);
  const [notes, setNotes] = useState(recommendationSeed?.formSnapshot.notes ?? '');
  const [formSnapshot, setFormSnapshot] = useState(recommendationSeed?.formSnapshot ?? null);
  const [matchedVisitors, setMatchedVisitors] = useState(() => recommendationSeed ? [recommendationSeed.provider] : []);
  const [providerFilters, setProviderFilters] = useState([]);
  const [searchingProviders, setSearchingProviders] = useState(false);
  const searchAttempt = useRef(null);
  const searchInProgress = useRef(false);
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
    if (searchInProgress.current) return;
    const error = bookingError(service, groups);
    if (error) {
      toast.error(error);
      return;
    }
    setFormSnapshot({ service, startDate, groups, notes });
    if (!sessionUser?.userId) {
      toast.error('Please login again. Resident session is missing.');
      return;
    }
    searchInProgress.current = true;
    setSearchingProviders(true);
    try {
      const deliveryGroups = requestGroups(service, groups);
      const serviceType = serviceLabel(service);
      const search = {
        residentId: sessionUser.userId,
        startDate,
        serviceType,
        providerId: recommendedVisitor?.isReplacement || advertisedBooking ? Number(recommendedVisitor.providerId) : null,
        groups: deliveryGroups.map((group) => ({
          selectedDays: group.days,
          fromTime: group.from,
          toTime: group.to,
          selectedProducts: group.items.map((item) => item.productName),
        })),
      };
      const key = JSON.stringify(search);
      if (searchAttempt.current?.key !== key) searchAttempt.current = { key, id: requestId() };
      const { providers } = await axios.post('/serviceprovider/booking-search', { ...search, searchId: searchAttempt.current.id });
      const mapped = providerCards(providers, deliveryGroups, serviceType, startDate);
      searchAttempt.current = null;
      setMatchedVisitors(mapped);
      setSelectedVisitor((current) => mapped.some((provider) => provider.id === current) ? current : null);
      if (!mapped.length) toast.info('No nearby provider has availability during the requested hours on each selected day and offers the selected products.');
      setStep('visitors');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not find providers');
    } finally {
      searchInProgress.current = false;
      setSearchingProviders(false);
    }
  }

  const selectedProvider = matchedVisitors.find((provider) => provider.id === selectedVisitor);

  async function sendBooking() {
    if (sendingRequest || !selectedProvider || !formSnapshot || !sessionUser?.userId) return;
    setSendingRequest(true);
    try {
      const bookingGroups = requestGroups(formSnapshot.service, formSnapshot.groups);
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
        recommendationId: recommendedVisitor?.serviceStartOn ? recommendedVisitor.recommendationId : undefined,
        advertisementNotificationId: advertisedBooking
          ? recommendedVisitor.advertisementNotificationId : undefined,
      });
      toast.success(saved?.message || 'Service request saved to database');
      setStep('confirm');
      if (onRequestSent) void Promise.resolve().then(onRequestSent).catch(() => {});
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save service request');
    } finally {
      setSendingRequest(false);
    }
  }

  let content;
  if (step === 'confirm') {
    content = /* Child props go to RequestSent (RequestService.jsx). */ <RequestSent onClose={onClose} />;
  } else if (step === 'summary') {
    content = (
      // Child props go to BookingSummary (src/app/resident/request-service/RequestSummary.jsx).
      <BookingSummary
        selectedProvider={selectedProvider}
        formSnapshot={formSnapshot}
        setStep={setStep}
        backStep={recommendedVisitor ? 'details' : 'visitors'}
        onConfirm={sendBooking}
        sendingRequest={sendingRequest}
      />
    );
  } else if (step === 'visitors') {
    content = (
      // Child props go to ProviderPicker (src/app/resident/request-service/ProviderList.jsx).
      <ProviderPicker
        matchedVisitors={matchedVisitors}
        searchingProviders={searchingProviders}
        selectedVisitor={selectedVisitor}
        setSelectedVisitor={setSelectedVisitor}
        filters={providerFilters}
        setFilters={setProviderFilters}
        setStep={setStep}
      />
    );
  } else {
    content = (
      // Child props go to RequestDetails (RequestService.jsx).
      <RequestDetails
        onClose={onClose}
        service={service}
        setService={setService}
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

// Parent props come from RequestService (RequestService.jsx).
function RequestDetails({
  onClose, service, setService, setGroups, startDate, setStartDate, groups,
  updateGroup, removeGroup, addGroup, notes, setNotes, handleDetailsNext,
}) {
  return (
    <div className="request-details-column">
      <div className="request-details-panel">
        <div className="request-details-row">
          <button onClick={onClose} className="request-details-button">
            {/* Child props go to ArrowLeft (lucide-react). */}
            <ArrowLeft className="request-details-size-arrowleft" />
          </button>
          <div>
            <h1 className="request-details-new-subscription-title">New Subscription</h1>
            <p className="request-details-configure-your-service-schedule-text">Configure your service schedule</p>
          </div>
        </div>
      </div>

      <div className="request-details-panel-2">
        {/* Child props go to SettingsCard (RequestService.jsx). */}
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
        {/* Child props go to SettingsCard (RequestService.jsx). */}
        <SettingsCard title="Start Date">
          <div className="request-details-panel-6">
            {/* Child props go to Calendar (lucide-react). */}
            <Calendar className="request-details-size-calendar" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="request-details-date-field"
            />
          </div>
        </SettingsCard>

        <div className="request-details-panel-7">
          <div className="request-details-row-3">
            <div className="request-details-panel-8" />
            <p className="request-details-schedule-groups-text">Schedule Groups</p>
            <span className="request-details-group-label">
              {groups.length} group{groups.length !== 1 ? 's' : ''}
            </span>
          </div>
          <p className="request-details-text">
            Each group = a set of days sharing the same time &amp; service details. Add multiple groups for different day combinations.
          </p>

          {/* Child props go to AnimatePresence (motion/react). */}
          <AnimatePresence mode="popLayout">
            {groups.map((group, i) => (
              // Child props go to GroupCard (RequestService.jsx).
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

          {/* Child props go to motion.button (motion/react). */}
          <motion.button
            layout
            type="button"
            onClick={addGroup}
            className="request-details-button-5"
          >
            {/* Child props go to Plus (lucide-react). */}
            <Plus className="request-details-size-plus" />
            Add Another Day Group
          </motion.button>
        </div>

        {/* Child props go to SettingsCard (RequestService.jsx). */}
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
        {/* Child props go to Button (src/global/components/common/common.jsx). */}
        <Button onClick={handleDetailsNext} className="request-details-size-find-providers-button">
          Find Providers
        </Button>
      </div>
    </div>
  );
}

// Parent props come from RequestDetails (RequestService.jsx).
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
    // Child props go to motion.div (motion/react).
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
          <span className="request-details-label-6">{group.days.length > 0 ? group.days.join(', ') : 'Select days below'}</span>
        </div>
        {total > 1 && (
          <button
            type="button"
            onClick={onRemove}
            className="request-details-button-6"
          >
            {/* Child props go to X (lucide-react). */}
            <X className="request-details-size-x" />
          </button>
        )}
      </div>

      <div className="request-details-panel-11">
        <div>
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
        </div>

        <div>
          <p className="request-details-time-slot-text">
            {/* Child props go to Clock (lucide-react). */}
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
              {/* Child props go to ProductChips (RequestService.jsx). */}
              <ProductChips products={MILK_PRODUCTS} selectedIds={group.milkProducts} onToggle={toggleMilk} />
            </div>
            {/* Child props go to ProductQuantities (RequestService.jsx). */}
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
              {/* Child props go to Stepper (RequestService.jsx). */}
              <Stepper value={group.garbageKg} step={0.5} unit="kg" min={0.5} onChange={(kg) => onChange({ garbageKg: kg })} />
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// Parent props come from RequestDetails (RequestService.jsx).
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

// Parent props come from GroupCard, ProductQuantities (RequestService.jsx).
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
        {/* Child props go to Minus (lucide-react). */}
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
        {/* Child props go to Plus (lucide-react). */}
        <Plus className="service-product-picker-size-plus" />
      </button>
    </div>
  );
}

// Parent props come from GroupCard (RequestService.jsx).
export function ProductChips({ products, selectedIds, onToggle, disabled }) {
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

// Parent props come from GroupCard (RequestService.jsx).
export function ProductQuantities({ products, quantities, onChange, priceLabel, disabled, max, editable }) {
  return (
    // Child props go to AnimatePresence (motion/react).
    <AnimatePresence>
      {products.length > 0 && (
        // Child props go to motion.div (motion/react).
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
                  {/* Child props go to Stepper (RequestService.jsx). */}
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

// Parent props come from RequestService (RequestService.jsx).
function RequestSent({ onClose }) {
  return (
    <div className="request-sent-column">
      {/* Child props go to motion.div (motion/react). */}
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="request-sent-row"
      >
        {/* Child props go to CheckCircle2 (lucide-react). */}
        <CheckCircle2 className="request-sent-size-checkcircle2" />
      </motion.div>
      <h2 className="request-sent-request-sent-heading">Request Sent!</h2>
      <p className="request-sent-text">
        Your subscription request has been sent. You will be notified when the provider accepts.
      </p>
      {/* Child props go to Button (src/global/components/common/common.jsx). */}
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

function makeRecommendedBooking(recommendation) {
  const advertisedBooking = bookableAdTypes.includes(recommendation.advertisementType);
  const serviceName = String(recommendation.serviceName ?? '').toLowerCase();
  const service = serviceName.includes('milk') ? 'milkman'
    : serviceName.includes('newspaper') ? 'newspaper'
      : serviceName.includes('garbage') || serviceName.includes('waste') ? 'garbage' : '';
  if (!service) return null;

  const prices = (recommendation.priceList ?? []).map((item) => ({
    productName: String(item.productName ?? ''),
    unit: String(item.unit ?? ''),
    price: Number(item.price ?? 0),
  }));
  const matching = (catalog) => catalog.filter((item) => prices.some((price) => price.productName.toLowerCase() === item.db.toLowerCase()));
  const catalog = service === 'milkman' ? MILK_PRODUCTS : service === 'newspaper' ? NEWSPAPERS : [];
  const products = matching(catalog);
  const product = products[0] ?? (recommendation.isReplacement ? catalog[0] : undefined);
  if (service !== 'garbage' && !product) return null;

  const shift = recommendation.isReplacement || advertisedBooking ? recommendation.serviceSchedule?.find((item) =>
    expandDays(item.days).length && item.startTime && item.endTime) : null;

  const group = {
    ...newGroup(),
    days: shift ? expandDays(shift.days) : [...WEEKDAYS],
    from: shift ? String(shift.startTime).slice(0, 5) : '06:00',
    to: shift ? String(shift.endTime).slice(0, 5) : '07:00',
    milkProducts: service === 'milkman' ? [product.id] : [],
    productQtys: service === 'milkman' ? { [product.id]: product.def } : {},
    papers: service === 'newspaper' ? [product.id] : [],
    garbageProductName: advertisedBooking && service === 'garbage'
      ? (prices.find((price) => price.productName === 'Garbage Collection') ?? prices[0])?.productName
      : undefined,
  };
  const today = projectDateKey();
  const earliestStart = recommendation.serviceStartOn?.slice(0, 10);
  const startDate = earliestStart && earliestStart > today ? earliestStart : today;
  const formSnapshot = { service, startDate, groups: [group], notes: '' };
  const selectedItems = requestGroups(service, [group]).flatMap((entry) => entry.items);
  const estimatedMonthly = selectedItems.reduce((total, item) => {
    const price = prices.find((row) => row.productName.toLowerCase() === item.productName.toLowerCase());
    return total + Number(price?.price ?? 0) * item.quantity * group.days.length * (52 / 12);
  }, 0);
  const area = [recommendation.area, recommendation.city].filter(Boolean).join(', ');

  return {
    service,
    formSnapshot,
    provider: {
      id: String(recommendation.providerId),
      name: String(recommendation.providerName ?? 'Recommended visitor'),
      profession: String(recommendation.serviceName),
      rating: Number(recommendation.rating ?? 0),
      ratingCount: Number(recommendation.ratingCount ?? 0),
      distance: advertisedBooking && recommendation.distanceKm != null ? `${Number(recommendation.distanceKm).toFixed(2)} km` : 'Neighbour recommended',
      recommendationLabel: recommendation.isReplacement ? 'Recommended by your previous provider'
        : advertisedBooking && recommendation.distanceKm == null ? 'Local visitor advertisement' : undefined,
      available: true,
      area,
      estimatedMonthly,
      priceList: prices,
    },
  };
}
