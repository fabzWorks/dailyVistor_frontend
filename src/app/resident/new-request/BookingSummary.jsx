import { ArrowLeft, MapPin, Clock, CheckCircle2, Package, Banknote, CalendarDays } from 'lucide-react';
import { Button, Initials } from '@/global/components';
import { time12 } from '@/lib/deliveryTime';
import './BookingSummary.css';

export function BookingSummary({
  selectedProvider, formSnapshot, setStep, onConfirm, sendingRequest,
}) {
  const serviceLabel = SERVICE_OPTIONS.find((s) => s.id === formSnapshot?.service)?.label ?? '';
  const activeGroups = (formSnapshot?.groups ?? []).filter((g) => g.days.length > 0);
  const priceOf = (dbName) => selectedProvider?.priceList?.find((p) => p.productName.toLowerCase() === dbName.toLowerCase())?.price;
  const rates = selectedProvider?.priceList?.length ? selectedProvider.priceList : undefined;

  const weeklyTotal = activeGroups.reduce((sum, group) => sum + buildItems(formSnapshot?.service, group).reduce((dayTotal, item) => dayTotal + Number(priceOf(item.productName) ?? 0) * Number(item.quantity || 0), 0) * group.days.length, 0);
  const totalMonthly = selectedProvider?.estimatedMonthly ?? (weeklyTotal * 52 / 12);
  const dailyTotal = activeGroups.flatMap((g) => buildItems(formSnapshot?.service, g)).reduce((sum, item) => sum + Number(priceOf(item.productName) ?? 0) * Number(item.quantity || 0), 0);

  return (
    <div className="booking-summary-column">
      <div className="booking-summary-row">
        <button onClick={() => setStep('visitors')} className="booking-summary-button">
          <ArrowLeft className="booking-summary-size-arrowleft" />
        </button>
        <div>
          <h1 className="booking-summary-booking-summary-title">{formSnapshot?.mode === 'daily' ? "Today's service order" : 'Booking Summary'}</h1>
          <p className="booking-summary-review-before-confirming-text">{formSnapshot?.mode === 'daily' ? 'Pay cash after delivery' : 'Review before confirming'}</p>
        </div>
      </div>

      <div className="booking-summary-panel">
        {selectedProvider && (
          <div className="booking-summary-row-2">
            <Initials name={selectedProvider.name} className="booking-summary-size-initials" />
            <div className="booking-summary-panel-2">
              <p className="booking-summary-text">{selectedProvider.name}</p>
              <p className="booking-summary-text-2">{selectedProvider.profession}</p>
              <p className="booking-summary-away-text">
                <MapPin className="booking-summary-size-mappin" />
                {selectedProvider.distance} away
              </p>
            </div>
            <div className="booking-summary-panel-3">
              <p className="booking-summary-service-text">Service</p>
              <p className="booking-summary-text-3">{serviceLabel}</p>
            </div>
          </div>
        )}

        <div className="booking-summary-panel-4">
          <div className="booking-summary-row-3">
            <div className="booking-summary-row-4">
              <CalendarDays className="booking-summary-size-calendardays" />
            </div>
            <div>
              <p className="booking-summary-start-date-text">Start Date</p>
              <p className="booking-summary-text-4">
                {new Date(formSnapshot?.startDate + 'T00:00:00').toLocaleDateString('en-PK', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>
        </div>

        <div className="booking-summary-panel-5">
            <p className="booking-summary-delivery-schedule-text">{formSnapshot?.mode === 'daily' ? 'Today only' : `${formSnapshot?.mode === 'weekly' ? 'Weekly' : 'Monthly'} service schedule`}</p>
          {activeGroups.map((g, i) => (
            <div key={g.id} className="booking-summary-panel-6">
              <div className="booking-summary-row-5">
                <span className="booking-summary-label">
                  {i + 1}
                </span>
                <div className="booking-summary-panel-2">
                  <p className="booking-summary-text-5">
                    {g.days.length === 7 ? 'Every Day' : g.days.map((d) => FULL_DAYS[d] ?? d).join(' · ')}
                  </p>
                </div>
                <span className="booking-summary-week-label">
                  {g.days.length}×/week
                </span>
              </div>

              <div className="booking-summary-panel-7">
                <div className="booking-summary-row-6">
                  <Clock className="booking-summary-size-clock" />
                  <span className="booking-summary-label-2">
                    {time12(g.from)} – {time12(g.to)}
                  </span>
                  <span className="booking-summary-delivery-window-label">Delivery window</span>
                </div>

                {formSnapshot.service === 'milkman' && (
                  <div className="booking-summary-panel-8">
                    <p className="booking-summary-items-ordered-text">
                      <Package className="booking-summary-size-mappin" /> Items ordered
                    </p>
                    <div className="booking-summary-grid">
                      {Object.entries(g.productQtys).map(([pid, qty]) => {
                        const p = MILK_PRODUCTS.find((x) => x.id === pid);
                        if (!p) return null;
                        const rate = priceOf(p.db);
                        return (
                          <div key={pid} className="booking-summary-panel-9">
                            <div className="booking-summary-row-7">
                              <span className="booking-summary-label-3">{p.icon}</span>
                              <span className="booking-summary-label-4">{p.label}</span>
                            </div>
                            <p className="booking-summary-text-6">
                              {qty} {p.unit}
                            </p>
                            {rate && (
                              <p className="booking-summary-rs-text">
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
                  <div className="booking-summary-panel-8">
                    <p className="booking-summary-items-ordered-text">
                      <Package className="booking-summary-size-mappin" /> Newspapers selected
                    </p>
                    <div className="booking-summary-row-8">
                      {g.papers.map((id) => {
                        const n = NEWSPAPERS.find((x) => x.id === id);
                        return n ? (
                          <span
                            key={id}
                            className="booking-summary-label-5"
                          >
                            📰 {n.label}
                            <span className="booking-summary-label-6">{n.lang}</span>
                          </span>
                        ) : null;
                      })}
                    </div>
                    <p className="booking-summary-text-7">
                      {g.papers
                        .map((id) => NEWSPAPERS.find((n) => n.id === id))
                        .filter(Boolean)
                        .map((n) => `${n.label} Rs. ${priceOf(n.db) ?? '—'}`)
                        .join(' · ')}
                    </p>
                  </div>
                )}

                {formSnapshot.service === 'garbage' && (
                  <div className="booking-summary-row-9">
                    <div className="booking-summary-row-10">
                      <span className="booking-summary-label-7">🗑️</span>
                      <div>
                        <p className="booking-summary-estimated-garbage-text">Estimated Garbage</p>
                        {priceOf('Garbage Collection') != null && (
                          <p className="booking-summary-rs-kg-text">@ Rs. {priceOf('Garbage Collection')}/kg</p>
                        )}
                      </div>
                    </div>
                    <p className="booking-summary-text-4">~{g.garbageKg} kg/day</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {formSnapshot?.mode === 'daily' ? (
          <div className="booking-summary-panel-6">
            <p className="booking-summary-provider-pricing-text">Cash due after delivery</p>
            <p className="booking-summary-rs-text-2">Rs. {dailyTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</p>
          </div>
        ) : formSnapshot?.mode === 'weekly' ? (
          <div className="booking-summary-panel-6">
            <p className="booking-summary-provider-pricing-text">Estimated weekly cash payment</p>
            <p className="booking-summary-rs-text-2">Rs. {weeklyTotal.toLocaleString('en-PK', { minimumFractionDigits: 2 })}</p>
          </div>
        ) : totalMonthly > 0 && (
          <div className="booking-summary-panel-6">
            <div className="booking-summary-row-11">
              <Banknote className="booking-summary-size-banknote" />
              <p className="booking-summary-provider-pricing-text">Provider Pricing</p>
            </div>
            <div className="booking-summary-panel-7">
              <div className="booking-summary-panel-8">
                {(rates ?? [])
                  .filter((r) =>
                    activeGroups.some((g) =>
                      buildItems(formSnapshot.service, g).some((it) => it.productName.toLowerCase() === r.productName.toLowerCase()),
                    ),
                  )
                  .map((r) => (
                    <div key={r.productName} className="booking-summary-row-12">
                      <span>{r.productName}</span>
                      <span className="booking-summary-rs-label">
                        Rs. {r.price} / {r.unit}
                      </span>
                    </div>
                  ))}
              </div>

              <div className="booking-summary-row-13">
                <div>
                  <p className="booking-summary-text-7">Estimated first-month total</p>
                  <p className="booking-summary-rs-kg-text">From the start date through month-end</p>
                </div>
                <p className="booking-summary-rs-text-2">Rs. {totalMonthly.toLocaleString('en-PK')}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="booking-summary-panel-10">
        <Button
          onClick={onConfirm}
          disabled={sendingRequest}
          className="booking-summary-size-confirm-booking-button"
        >
          <CheckCircle2 className="booking-summary-size-checkcircle2" /> {formSnapshot?.mode === 'daily' ? 'Place today’s order' : 'Confirm Booking'}
        </Button>
      </div>
    </div>
  );
}

export const SERVICE_OPTIONS = [
  { id: 'milkman', label: 'Milkman', icon: '🥛' },
  { id: 'newspaper', label: 'Newspaper', icon: '📰' },
  { id: 'garbage', label: 'Garbage Collector', icon: '🗑️' },
];

export function serviceLabel(serviceId) {
  return SERVICE_OPTIONS.find((service) => service.id === serviceId)?.label || serviceId;
}


export const MILK_PRODUCTS = [
  { id: 'cow', label: 'Cow Milk', db: 'Cow Milk', icon: '🐄', unit: 'L', step: 0.5, def: 1 },
  { id: 'goat', label: 'Goat Milk', db: 'Goat Milk', icon: '🐐', unit: 'L', step: 0.5, def: 0.5 },
  { id: 'camel', label: 'Camel Milk', db: 'Camel Milk', icon: '🐪', unit: 'L', step: 0.5, def: 0.5 },
  { id: 'cheese', label: 'Cheese', db: 'Cheese', icon: '🧀', unit: 'kg', step: 0.25, def: 0.25 },
  { id: 'ghee', label: 'Ghee', db: 'Butter / Ghee', icon: '🧈', unit: 'kg', step: 0.25, def: 0.25 },
];


export const NEWSPAPERS = [
  { id: 'dawn', label: 'Dawn', db: 'Dawn', lang: 'EN' },
  { id: 'thenews', label: 'The News', db: 'The News', lang: 'EN' },
  { id: 'jang', label: 'Jang', db: 'Jang', lang: 'UR' },
  { id: 'express', label: 'Express', db: 'Express', lang: 'UR' },
  { id: 'tribune', label: 'Tribune', db: 'Tribune', lang: 'EN' },
  { id: 'geo', label: 'Geo', db: 'Geo', lang: 'UR' },
];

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

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const FULL_DAYS = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export function requestGroups(service, groups) {
  return groups.filter((group) => group.days.length > 0).map((group) => ({
    days: group.days.map((day) => FULL_DAYS[day] ?? day),
    from: group.from,
    to: group.to === '00:00' ? '24:00' : group.to,
    items: buildItems(service, group),
  }));
}
