'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Minus, Newspaper, Package, Plus, Send, X } from 'lucide-react';
import axios from '@/lib/axios';
import { projectNow } from '@/lib/projectClock';

const money = (value) => `Rs. ${Number(value || 0).toLocaleString('en-PK')}`;

function requestDeadline(date, visitTime) {
  const match = String(visitTime || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (match[3]) hour = (hour % 12) + (match[3].toUpperCase() === 'PM' ? 12 : 0);
  const deadline = new Date(`${date}T00:00:00`);
  deadline.setHours(hour, minute, 0, 0);
  deadline.setMinutes(deadline.getMinutes() - 30);
  return deadline;
}

export function ExtraServiceRequest({ subscription, date, residentId, nextDayMilk = false, neighbourId = null, onSent }) {
  const [open, setOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [prices, setPrices] = useState([]);
  const [requests, setRequests] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [quantities, setQuantities] = useState({});

  const deadline = requestDeadline(date, subscription.visitTime);
  const canRequest = deadline && projectNow() < deadline;

  useEffect(() => {
    if (!residentId) return undefined;
    let cancelled = false;
    const refreshRequests = () => axios.get(`/extra-service-requests/resident/${residentId}`).then((residentRequests) => {
      if (cancelled) return;
      setRequests(residentRequests ?? []);
    });
    void refreshRequests().catch(() => {});
    const timer = window.setInterval(() => { void refreshRequests().catch(() => {}); }, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [residentId]);

  useEffect(() => {
    if (!open || !subscription.visitorId) return undefined;
    let cancelled = false;
    setLoading(true);
    axios.get(`/catalog/providers/${subscription.visitorId}/prices`).then((providerPrices) => {
      if (!cancelled) setPrices(providerPrices ?? []);
    }).catch((error) => {
      if (!cancelled) toast.error(error.message || 'Extra service options load nahi huay');
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [open, subscription.visitorId]);

  const currentRequest = requests.find((request) =>
    String(request.subscriptionId) === String(subscription.id)
    && String(request.serviceDate).slice(0, 10) === date
    && request.status !== 'DECLINED'
    && Boolean(request.recipientName) === nextDayMilk);

  const products = useMemo(() => prices
    .filter((price) => Number(price.productId) > 0 && Number(price.price) >= 0 && String(price.productName ?? '').trim())
    .filter((price) => !nextDayMilk || /milk/i.test(price.productName))
    .map((price) => ({
      id: String(price.productId),
      productId: Number(price.productId),
      label: price.productName,
      unit: price.unit || 'unit',
      step: /^(l|kg)$/i.test(price.unit || '') ? 0.5 : 1,
      def: 1,
      price: Number(price.price),
    })), [prices, nextDayMilk]);
  const selectedProducts = products.filter((product) => selectedIds.includes(product.id));
  const total = selectedProducts.reduce((sum, product) => sum + product.price * Number(quantities[product.id] ?? product.def), 0);

  function toggleProduct(id) {
    const product = products.find((item) => item.id === id);
    if (!product) return;
    if (selectedIds.includes(id)) {
      setSelectedIds((current) => current.filter((item) => item !== id));
      return;
    }
    setQuantities((current) => ({ ...current, [id]: product.def }));
    setSelectedIds((current) => [...current, id]);
  }

  function quantityText(product) {
    const value = Number(quantities[product.id] ?? product.def);
    return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  }

  function changeQuantity(product, direction) {
    const current = Number(quantities[product.id] ?? product.def);
    if (direction < 0 && current <= product.step) {
      setSelectedIds((selected) => selected.filter((id) => id !== product.id));
      return;
    }
    setQuantities((currentValues) => ({
      ...currentValues,
      [product.id]: Math.max(product.step, Math.min(999, current + direction * product.step)),
    }));
  }

  async function sendRequest(event) {
    event.preventDefault();
    if (!selectedProducts.length || saving) return;
    setSaving(true);
    try {
      const result = await axios.post(nextDayMilk ? '/extra-service-requests/next-day-milk' : '/extra-service-requests', {
        residentId: Number(residentId),
        subscriptionId: Number(subscription.id),
        serviceDate: date,
        ...(nextDayMilk && { neighbourId }),
        items: selectedProducts.map((product) => ({
          productId: product.productId,
          quantity: Number(quantities[product.id] ?? product.def),
        })),
      });
      setRequests((current) => [result, ...current]);
      setSelectedIds([]);
      setQuantities({});
      toast.success('Extra service request visitor ko bhej di hai');
      void onSent?.();
    } catch (error) {
      toast.error(error.message || 'Request send nahi hui');
    } finally {
      setSaving(false);
    }
  }

  if (!canRequest && !currentRequest) {
    return nextDayMilk ? <p role="status">The request window has closed for {date}.</p> : null;
  }

  return (
    <section className="extra-service-request-panel">
      {currentRequest ? (
        <>
          <h3 className="extra-service-request-heading">Extra service request</h3>
          <p className="extra-service-request-status">{currentRequest.status === 'ACCEPTED' ? 'Visitor ne request accept kar li.' : 'Visitor ke jawab ka intezar hai.'}</p>
          {currentRequest.recipientName && <p>Deliver to {currentRequest.recipientName} · {currentRequest.recipientAddress}</p>}
          {(currentRequest.items ?? []).map((item) => (
            <article key={`${item.productId}-${item.productName}`} className="extra-service-request-product-card">
              <span className="extra-service-request-product-icon"><Package size={22} aria-hidden="true" /></span>
              <div className="extra-service-request-product-info">
                <p className="extra-service-request-product-name">{item.productName}</p>
                <p className="extra-service-request-product-price">{money(item.unitPrice)} / {item.unit}</p>
              </div>
              <strong className="extra-service-request-accepted-quantity">{item.quantity} {item.unit}</strong>
              <strong>{money(item.totalPrice)}</strong>
            </article>
          ))}
          <div className="extra-service-request-summary">
            <p>Summary for {date}:</p>
            <strong>{money(currentRequest.totalAmount)}</strong>
            <span>{(currentRequest.items ?? []).map((item) => `${item.productName} × ${item.quantity} ${item.unit}`).join(' · ')}</span>
          </div>
        </>
      ) : !canRequest ? (
        <p className="extra-service-request-status">Request window band ho chuki hai. Visitor ke jawab ka intezar hai.</p>
      ) : !open ? (
        <button type="button" className="extra-service-request-open" onClick={() => setOpen(true)}>
          <Plus size={18} aria-hidden="true" /> {nextDayMilk ? 'Request extra milk' : 'Request extra service'}
        </button>
      ) : (
        <form onSubmit={sendRequest}>
          <div className="extra-service-request-header">
            <div>
              <h3 className="extra-service-request-heading">{nextDayMilk ? 'Extra milk' : 'Edit Service'} · {date}</h3>
              <p className="extra-service-request-status">Visitor se delivery se kam az kam 30 minutes pehle request karein.</p>
            </div>
            <button type="button" className="extra-service-request-cancel" aria-label="Close service editor" onClick={() => setOpen(false)}><X size={20} /></button>
          </div>
          <p className="extra-service-request-select-title">Select Products For {date}: <span>{products.length} items available</span></p>
          {loading ? <p className="extra-service-request-status">Products load ho rahe hain...</p> : products.length ? (
            <>
              <div className="extra-service-request-product-list">
                {products.map((product) => {
                  const selected = selectedIds.includes(product.id);
                  const Icon = /newspaper|paper/i.test(product.label) ? Newspaper : Package;
                  return (
                    <article key={product.id} className="extra-service-request-product-card">
                      <span className="extra-service-request-product-icon"><Icon size={22} aria-hidden="true" /></span>
                      <div className="extra-service-request-product-info">
                        <p className="extra-service-request-product-name">{product.label}</p>
                        <p className="extra-service-request-product-price">{money(product.price)} / {product.unit}</p>
                      </div>
                      {selected ? (
                        <div className="extra-service-request-quantity-control">
                          <button type="button" aria-label={`Decrease ${product.label}`} onClick={() => changeQuantity(product, -1)} disabled={saving}><Minus size={15} /></button>
                          <span>{quantityText(product)} {product.unit}</span>
                          <button type="button" aria-label={`Add one more ${product.label}`} onClick={() => changeQuantity(product, 1)} disabled={saving}><Plus size={15} /></button>
                        </div>
                      ) : (
                        <button type="button" className="extra-service-request-add" onClick={() => toggleProduct(product.id)} disabled={saving}>
                          <Plus size={16} aria-hidden="true" /> Add
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
              <div className="extra-service-request-summary">
                <p>Summary for this date:</p>
                <strong>{money(total)}</strong>
                <span>{selectedProducts.length
                  ? selectedProducts.map((product) => `${product.label} × ${quantityText(product)} ${product.unit}`).join(' · ')
                  : 'Abhi koi product select nahi kiya.'}
                </span>
              </div>
              <div className="extra-service-request-footer">
                <button type="submit" className="extra-service-request-submit" disabled={saving || !selectedProducts.length}>
                  <Send size={17} aria-hidden="true" /> {saving ? 'Sending...' : 'Save & Send Request to Visitor'}
                </button>
              </div>
            </>
          ) : <p className="extra-service-request-status">{nextDayMilk
            ? 'Your visitor has no milk products available in their price catalog.'
            : 'Visitor ke product/price catalog mein koi product nahi mila. Visitor ko signup ya profile mein apne products aur prices add karne honge.'}</p>}
        </form>
      )}
    </section>
  );
}
