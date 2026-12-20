import { ArrowLeft, Calendar, Clock, Plus, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '@/global/components';
import { MILK_PRODUCTS, ProductChips, ProductQuantities, Stepper } from '../../ServiceProductPicker/ServiceProductPicker';
import { SERVICE_OPTIONS, NEWSPAPERS, WEEKDAYS, newGroup } from '../requestForm';
import './RequestDetails.css';

export function RequestDetails({
  onClose, service, setService, setGroups, startDate, setStartDate, groups,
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
            <h1 className="request-details-new-subscription-title">New Subscription</h1>
            <p className="request-details-configure-your-service-schedule-text">Configure your service schedule</p>
          </div>
        </div>
      </div>

      <div className="request-details-panel-2">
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
        <SettingsCard title="Start Date">
          <div className="request-details-panel-6">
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

          <AnimatePresence mode="popLayout">
            {groups.map((group, i) => (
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

          <motion.button
            layout
            type="button"
            onClick={addGroup}
            className="request-details-button-5"
          >
            <Plus className="request-details-size-plus" />
            Add Another Day Group
          </motion.button>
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
