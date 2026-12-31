import { motion, AnimatePresence } from 'motion/react';
import { SectionLabel } from '../SignupFields/SignupFields';
import { SignupShifts } from '../SignupShifts/SignupShifts';
import { GARBAGE_PRODUCTS, MILK_PRODUCTS, NEWSPAPER_TYPES, SERVICES } from '../signupOptions';
import './VisitorSignupFields.css';

// Parent props come from UnifiedSignup (src/app/auth/components/signup/UnifiedSignup.jsx).
export function VisitorSignupFields({ form, patch, isVisitor }) {
  return (
    // Child props go to AnimatePresence (motion/react).
    <AnimatePresence>
      {isVisitor && (
        // Child props go to motion.div (motion/react).
        <motion.div
          key="visitor-extras"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.25 }}
          className="visitor-signup-fields-panel"
        >
          <div className="visitor-signup-fields-panel-2">
            {/* Child props go to SectionLabel (src/app/auth/components/signup/SignupFields/SignupFields.jsx). */}
            <SectionLabel>Service Radius (km) *</SectionLabel>
            <input
              type="number"
              min="1"
              max="500"
              value={form.serviceRadiusKm}
              onChange={(event) => patch({ serviceRadiusKm: event.target.value })}
              className="visitor-signup-fields-number-field"
            />
            <p className="visitor-signup-fields-text">Residents within this distance of your pinned location can find your service.</p>
          </div>

          <div className="visitor-signup-fields-panel-3">
            {/* Child props go to SectionLabel (src/app/auth/components/signup/SignupFields/SignupFields.jsx). */}
            <SectionLabel>Service *</SectionLabel>
            <div className="visitor-signup-fields-panel-4">
              {SERVICES.map((s) => (
                <div key={s.id}>
                  <button
                    type="button"
                    onClick={() => patch({ service: s.id, milkProducts: [], productPrices: {} })}
                    className={`visitor-signup-fields-button ${form.service === s.id ? 'visitor-signup-fields-button-2' : 'visitor-signup-fields-button-3'}`}
                  >
                    <span className="visitor-signup-fields-label">{s.icon}</span>
                    <span className={`visitor-signup-fields-label-2 ${form.service === s.id ? 'visitor-signup-fields-label-3' : 'visitor-signup-fields-label-4'}`}>
                      {s.label}
                    </span>
                    <div
                      className={`visitor-signup-fields-row ${form.service === s.id ? 'visitor-signup-fields-panel-5' : 'visitor-signup-fields-panel-6'}`}
                    >
                      {form.service === s.id && <div className="visitor-signup-fields-panel-7" />}
                    </div>
                  </button>

                  {/* Child props go to AnimatePresence (motion/react). */}
                  <AnimatePresence>
                    {form.service === 'milkman' && s.id === 'milkman' && (
                      // Child props go to motion.div (motion/react).
                      <motion.div
                        key="milk-opts"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="visitor-signup-fields-panel-8"
                      >
                        <div className="visitor-signup-fields-panel-9">
                          <p className="visitor-signup-fields-select-products-multi-select-text">Select Products (multi-select) *</p>
                          <div className="visitor-signup-fields-row-2">
                            {MILK_PRODUCTS.map((mp) => {
                              const on = form.milkProducts.includes(mp.id);
                              return (
                                <button
                                  key={mp.id}
                                  type="button"
                                  onClick={() => {
                                    const next = on ? form.milkProducts.filter((x) => x !== mp.id) : [...form.milkProducts, mp.id];
                                    const prices = { ...form.productPrices };
                                    if (!on) prices[mp.id] = prices[mp.id] ?? '';
                                    else delete prices[mp.id];
                                    patch({ milkProducts: next, productPrices: prices });
                                  }}
                                  className={`visitor-signup-fields-button-4 ${on ? 'visitor-signup-fields-button-on' : 'visitor-signup-fields-button-not-on'}`}
                                >
                                  <span>{mp.icon}</span> {mp.label}
                                </button>
                              );
                            })}
                          </div>

                          {/* Child props go to AnimatePresence (motion/react). */}
                          <AnimatePresence>
                            {form.milkProducts.length > 0 && (
                              // Child props go to motion.div (motion/react).
                              <motion.div
                                key="milk-prices"
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="visitor-signup-fields-panel-10"
                              >
                                <p className="visitor-signup-fields-set-your-prices-rs-text">Set Your Prices (Rs.)</p>
                                {MILK_PRODUCTS.filter((mp) => form.milkProducts.includes(mp.id)).map((mp) => (
                                  <div
                                    key={mp.id}
                                    className="visitor-signup-fields-row-3"
                                  >
                                    <span className="visitor-signup-fields-label-5">{mp.icon}</span>
                                    <span className="visitor-signup-fields-label-6">{mp.label}</span>
                                    <div className="visitor-signup-fields-row-4">
                                      <span className="visitor-signup-fields-rs-label">Rs.</span>
                                      <input
                                        type="number"
                                        min="0"
                                        inputMode="numeric"
                                        value={form.productPrices[mp.id] ?? ''}
                                        onChange={(e) => patch({ productPrices: { ...form.productPrices, [mp.id]: e.target.value } })}
                                        placeholder="0"
                                        className="visitor-signup-fields-number-field-2"
                                      />
                                      <span className="visitor-signup-fields-label-7">{mp.unit}</span>
                                    </div>
                                  </div>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Child props go to AnimatePresence (motion/react). */}
                  <AnimatePresence>
                    {form.service === 'newspaper' && s.id === 'newspaper' && (
                      // Child props go to motion.div (motion/react).
                      <motion.div
                        key="np-opts"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="visitor-signup-fields-panel-8"
                      >
                        <div className="visitor-signup-fields-panel-9">
                          <p className="visitor-signup-fields-select-products-multi-select-text">Newspapers You Sell (multi-select) *</p>
                          <div className="visitor-signup-fields-row-2">
                            {NEWSPAPER_TYPES.map((n) => {
                              const on = form.newspaperTypes.includes(n.id);
                              return (
                                <button
                                  key={n.id}
                                  type="button"
                                  onClick={() =>
                                    patch({
                                      newspaperTypes: on
                                        ? form.newspaperTypes.filter((x) => x !== n.id)
                                        : [...form.newspaperTypes, n.id],
                                    })
                                  }
                                  className={`visitor-signup-fields-button-5 ${on ? 'visitor-signup-fields-button-on' : 'visitor-signup-fields-button-not-on'}`}
                                >
                                  📰 {n.label}
                                  <span
                                    className={`visitor-signup-fields-label-8 ${on ? 'visitor-signup-fields-label-on' : 'visitor-signup-fields-label-not-on'}`}
                                  >
                                    {n.lang}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          <p className="visitor-signup-fields-set-your-prices-rs-text">Pricing</p>
                          <div className="visitor-signup-fields-row-3">
                            <span className="visitor-signup-fields-label-9">📰</span>
                            <span className="visitor-signup-fields-label-6">Charge per Newspaper</span>
                            <div className="visitor-signup-fields-row-4">
                              <span className="visitor-signup-fields-rs-label">Rs.</span>
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                value={form.newspaperPrice}
                                onChange={(e) => patch({ newspaperPrice: e.target.value })}
                                placeholder="0"
                                className="visitor-signup-fields-number-field-2"
                              />
                              <span className="visitor-signup-fields-piece-label">/ piece</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Child props go to AnimatePresence (motion/react). */}
                  <AnimatePresence>
                    {form.service === 'garbage' && s.id === 'garbage' && (
                      // Child props go to motion.div (motion/react).
                      <motion.div
                        key="gc-price"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="visitor-signup-fields-panel-8"
                      >
                        <div className="visitor-signup-fields-panel-9">
                          <p className="visitor-signup-fields-select-products-multi-select-text">Select garbage services and set prices *</p>
                          <div className="visitor-signup-fields-row-2">
                            {GARBAGE_PRODUCTS.map((product) => {
                              const selected = form.garbageProducts.includes(product.id);
                              return (
                                <button key={product.id} type="button"
                                  onClick={() => {
                                    const next = selected
                                      ? form.garbageProducts.filter((id) => id !== product.id)
                                      : [...form.garbageProducts, product.id];
                                    const prices = { ...form.garbagePrices };
                                    if (!selected) prices[product.id] = prices[product.id] ?? '';
                                    else delete prices[product.id];
                                    patch({ garbageProducts: next, garbagePrices: prices });
                                  }}
                                  className={`visitor-signup-fields-button-4 ${selected ? 'visitor-signup-fields-button-on' : 'visitor-signup-fields-button-not-on'}`}>
                                  {product.label}
                                </button>
                              );
                            })}
                          </div>
                          {GARBAGE_PRODUCTS.filter((product) => form.garbageProducts.includes(product.id)).map((product) => (
                            <div key={product.id} className="visitor-signup-fields-row-3">
                              <span className="visitor-signup-fields-label-6">{product.label}</span>
                              <div className="visitor-signup-fields-row-4">
                                <span className="visitor-signup-fields-rs-label">Rs.</span>
                                <input type="number" min="0.01" inputMode="decimal"
                                  value={form.garbagePrices[product.id] ?? ''}
                                  onChange={(event) => patch({ garbagePrices: { ...form.garbagePrices, [product.id]: event.target.value } })}
                                  placeholder="0" className="visitor-signup-fields-number-field-2" />
                                <span className="visitor-signup-fields-piece-label">{product.unit}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>

          {/* Child props go to SignupShifts (src/app/auth/components/signup/SignupShifts/SignupShifts.jsx). */}
          <SignupShifts timeSlots={form.timeSlots} updateTimeSlots={(timeSlots) => patch({ timeSlots })} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
