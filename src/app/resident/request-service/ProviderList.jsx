import { ArrowLeft, MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import { Card, Button, Initials } from '@/global/components';
import './ProviderList.css';

// Parent props come from RequestService (src/app/resident/request-service/RequestService.jsx).
export function ProviderPicker({ matchedVisitors, searchingProviders, selectedVisitor, setSelectedVisitor, setStep }) {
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
        ) : (
          matchedVisitors
            .filter((v) => v.available)
            .map((visitor, i) => (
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
                      <p className="provider-picker-text-2">
                        {visitor.profession}
                        {visitor.area ? ` · ${visitor.area}` : ''}
                      </p>
                      {!!visitor.estimatedMonthly && (
                        <p className="provider-picker-rs-first-month-text">
                          ≈ Rs. {visitor.estimatedMonthly.toLocaleString('en-PK')} first month
                        </p>
                      )}
                      <div className="provider-picker-row-3">
                        <span className="provider-picker-label">
                          {/* Child props go to MapPin (lucide-react). */}
                          <MapPin className="provider-picker-size-mappin" />
                          {visitor.distance}
                        </span>
                        <span className="provider-picker-accepting-label">Accepting</span>
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))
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

export function providerCards(result, groups, serviceType) {
  const rows = Array.isArray(result) ? result : result?.providers || [];
  const cards = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const id = String(row.provider_id ?? row.providerId ?? row.id ?? '');
    if (!id) continue;
    const prices = row.priceList ?? [];
    let weeklyCost = 0;
    for (const group of groups) {
      for (const item of group.items) {
        const product = prices.find((price) => price.productName === item.productName);
        weeklyCost += Number(product?.price ?? 0) * item.quantity * group.days.length;
      }
    }

    cards.push({
      id,
      name: String(row.user_name ?? row.userName ?? row.name ?? `Provider ${index + 1}`),
      profession: String(row.service_type ?? row.serviceType ?? serviceType),
      distance: row.distance != null ? `${Number(row.distance).toFixed(1)} km` : 'Nearby',
      available: true,
      area: String(row.area ?? row.address_line ?? ''),
      estimatedMonthly: weeklyCost * 52 / 12,
      priceList: prices.map((product) => ({
        productName: String(product.productName),
        unit: String(product.unit),
        price: Number(product.price),
      })),
    });
  }
  return cards;
}
