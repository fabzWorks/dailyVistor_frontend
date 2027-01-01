import { ArrowLeft, MapPin, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { Card, Button, Initials } from '@/global/components';
import { firstMonthDeliveries, providerRankingOptions, rankProviders } from './providerRanking';
import './ProviderList.css';

// Parent props come from RequestService (src/app/resident/request-service/RequestService.jsx).
export function ProviderPicker({ matchedVisitors, searchingProviders, selectedVisitor, setSelectedVisitor, filters, setFilters, setStep }) {
  const visitors = rankProviders(matchedVisitors.filter((visitor) => visitor.available), filters);

  function toggleFilter(key) {
    setFilters((current) => current.includes(key) ? current.filter((filter) => filter !== key) : [...current, key]);
  }

  return (
    <div className="provider-picker-column">
      <div className="provider-picker-row">
        <button onClick={() => setStep('details')} className="provider-picker-button">
          {/* Child props go to ArrowLeft (lucide-react). */}
          <ArrowLeft className="provider-picker-size-arrowleft" />
        </button>
        <div>
          <h1 className="provider-picker-select-provider-title">Select Provider</h1>
        </div>
      </div>
      <div key="provider-results" className="provider-picker-panel">
        {searchingProviders ? (
          <p className="provider-picker-finding-nearby-providers-text">Finding nearby providers...</p>
        ) : visitors.length ? (
          <>
            <fieldset className="provider-picker-filters">
              <legend>Sort providers</legend>
              <p>Select one or more. Selected filters have equal weight.</p>
              <div className="provider-picker-filter-options">
                {providerRankingOptions.map(({ key, label }) => (
                  <button key={key} type="button" aria-pressed={filters.includes(key)} onClick={() => toggleFilter(key)}>
                    {label}
                  </button>
                ))}
                {!!filters.length && <button type="button" className="provider-picker-clear-filters" onClick={() => setFilters([])}>Clear filters</button>}
              </div>
            </fieldset>
            {visitors.map((visitor, i) => (
              // Child props go to motion.div (motion/react).
              <motion.div
                key={visitor.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
              >
                {/* Child props go to Card (src/global/components/common/common.jsx). */}
                <Card
                  onClick={() => setSelectedVisitor(visitor.id)}
                  className={`provider-picker-card ${selectedVisitor === visitor.id ? 'provider-picker-card-2' : 'provider-picker-card-3'}`}
                >
                  <div className="provider-picker-row-2">
                    {/* Child props go to Initials (src/global/components/common/common.jsx). */}
                    <Initials name={visitor.name} className="provider-picker-size-initials" />
                    <div className="provider-picker-panel-2">
                      <p className="provider-picker-text">{visitor.name}</p>
                      <p className="provider-picker-rating">
                        <Star size={14} fill={visitor.ratingCount ? 'currentColor' : 'none'} aria-hidden="true" />
                        {visitor.ratingCount ? `${visitor.rating.toFixed(1)} / 5 - ${visitor.ratingCount} ratings` : 'New visitor - No ratings yet'}
                      </p>
                      {(visitor.qualityRating != null || visitor.quantityRating != null || filters.includes('quality') || filters.includes('quantity')) && (
                        <p className="provider-picker-criteria">
                          {(visitor.qualityRating != null || filters.includes('quality')) &&
                            <span>Quality {visitor.qualityRating != null ? `${visitor.qualityRating.toFixed(1)} / 5` : 'unrated'}</span>}
                          {(visitor.quantityRating != null || filters.includes('quantity')) &&
                            <span>Quantity {visitor.quantityRating != null ? `${visitor.quantityRating.toFixed(1)} / 5` : 'unrated'}</span>}
                        </p>
                      )}
                      <p className="provider-picker-text-2">
                        {visitor.profession}
                        {visitor.area ? ` · ${visitor.area}` : ''}
                      </p>
                      <p className="provider-picker-rs-first-month-text">
                        {visitor.estimatedMonthly == null ? 'Price estimate unavailable'
                          : `≈ Rs. ${visitor.estimatedMonthly.toLocaleString('en-PK', { maximumFractionDigits: 2 })} first month`}
                      </p>
                      <div className="provider-picker-row-3">
                        <span className="provider-picker-label">
                          {/* Child props go to MapPin (lucide-react). */}
                          <MapPin className="provider-picker-size-mappin" />
                          {visitor.distance}
                        </span>
                        <span className="provider-picker-accepting-label">Accepting</span>
                        {visitor.featured && <span className="provider-picker-featured-label">Sponsored</span>}
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </>
        ) : (
          <p className="provider-picker-finding-nearby-providers-text">No providers match your request.</p>
        )}
      </div>
      <div className="provider-picker-panel-3">
        {/* Child props go to Button (src/global/components/common/common.jsx). */}
        <Button disabled={!selectedVisitor} onClick={() => setStep('summary')} className="provider-picker-size-review-booking-button">
          Review Booking
        </Button>
      </div>
    </div>
  );
}

export function providerCards(result, groups, serviceType, startDate) {
  const rows = Array.isArray(result) ? result : result?.providers || [];
  const cards = [];
  const monthGroups = firstMonthDeliveries(groups, startDate);

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const id = String(row.provider_id ?? row.providerId ?? row.id ?? '');
    if (!id) continue;
    const prices = row.priceList ?? [];
    const productPrices = new Map(prices.filter((product) => product.price != null && Number.isFinite(Number(product.price)))
      .map((product) => [product.productName.trim().toLowerCase(), Number(product.price)]));
    const lineItems = monthGroups?.flatMap((group) => group.items.map((item) => ({
      price: productPrices.get(item.productName.trim().toLowerCase()),
      quantity: item.quantity * group.deliveries,
    })));
    const estimatedMonthly = lineItems?.length && lineItems.every((item) => item.price != null)
      ? lineItems.reduce((total, item) => total + item.price * item.quantity, 0)
      : null;
    const distance = numberOrNull(row.distanceKm ?? row.distance);

    cards.push({
      id,
      name: String(row.user_name ?? row.userName ?? row.name ?? `Provider ${index + 1}`),
      profession: String(row.service_type ?? row.serviceType ?? serviceType),
      rating: Number(row.averageRating ?? row.rating ?? 0),
      ratingCount: Number(row.ratingCount ?? 0),
      qualityRating: numberOrNull(row.averageQualityRating),
      quantityRating: numberOrNull(row.averageQuantityRating),
      distanceKm: distance,
      distance: distance == null ? 'Nearby' : `${distance.toFixed(1)} km`,
      available: true,
      featured: row.featured === true,
      area: String(row.area ?? row.address_line ?? ''),
      estimatedMonthly,
      priceList: prices.map((product) => ({
        productName: String(product.productName),
        unit: String(product.unit),
        price: Number(product.price),
      })),
    });
  }
  return cards;
}

function numberOrNull(value) {
  return value != null && Number.isFinite(Number(value)) ? Number(value) : null;
}
