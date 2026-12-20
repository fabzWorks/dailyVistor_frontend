import { Minus, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import './ServiceProductPicker.css';

export const MILK_PRODUCTS = [
  { id: 'cow', label: 'Cow Milk', db: 'Cow Milk', icon: '🐄', unit: 'L', step: 0.5, def: 1 },
  { id: 'goat', label: 'Goat Milk', db: 'Goat Milk', icon: '🐐', unit: 'L', step: 0.5, def: 0.5 },
  { id: 'camel', label: 'Camel Milk', db: 'Camel Milk', icon: '🐪', unit: 'L', step: 0.5, def: 0.5 },
  { id: 'cheese', label: 'Cheese', db: 'Cheese', icon: '🧀', unit: 'kg', step: 0.25, def: 0.25 },
  { id: 'ghee', label: 'Ghee', db: 'Butter / Ghee', icon: '🧈', unit: 'kg', step: 0.25, def: 0.25 },
];

export function Stepper({ value, step, min = 0, max = Infinity, unit, onChange, label = 'item', disabled = false, editable = false }) {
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

export function ProductQuantities({ products, quantities, onChange, priceLabel, disabled, max, editable }) {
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
