import { ArrowLeft, MapPin, Clock, CheckCircle2, Package, Banknote, CalendarDays } from 'lucide-react';
import { Button, Initials } from '@/global/components';
import { MILK_PRODUCTS } from '../../ServiceProductPicker/ServiceProductPicker';
import { time12 } from '../../../../../lib/deliveryTime';
import { SERVICE_OPTIONS, NEWSPAPERS, FULL_DAYS, buildItems } from '../requestForm';
import './BookingSummary.css';

export function BookingSummary({
  selectedProvider, formSnapshot, setStep, onConfirm, sendingRequest,
}) {
  const serviceLabel = SERVICE_OPTIONS.find((s) => s.id === formSnapshot?.service)?.label ?? '';
  const activeGroups = (formSnapshot?.groups ?? []).filter((g) => g.days.length > 0);
  const priceOf = (dbName) => selectedProvider?.priceList?.find((p) => p.productName.toLowerCase() === dbName.toLowerCase())?.price;
  const rates = selectedProvider?.priceList?.length ? selectedProvider.priceList : undefined;

  const totalMonthly = selectedProvider?.estimatedMonthly ?? 0;

  return (
    <div className="booking-summary-column">
      <div className="booking-summary-row">
        <button onClick={() => setStep('visitors')} className="booking-summary-button">
          <ArrowLeft className="booking-summary-size-arrowleft" />
        </button>
        <div>
          <h1 className="booking-summary-booking-summary-title">Booking Summary</h1>
          <p className="booking-summary-review-before-confirming-text">Review before confirming</p>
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
          <p className="booking-summary-delivery-schedule-text">Delivery Schedule</p>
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
                        const lineTotal = rate ? qty * rate : null;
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

        {totalMonthly > 0 && (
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
          <CheckCircle2 className="booking-summary-size-checkcircle2" /> Confirm Booking
        </Button>
      </div>
    </div>
  );
}
