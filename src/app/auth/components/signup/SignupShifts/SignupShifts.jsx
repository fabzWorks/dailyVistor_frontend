import { Clock, Plus, X } from 'lucide-react';
import { motion } from 'motion/react';
import { SectionLabel } from '../SignupFields/SignupFields';
import { DAYS } from '../signupOptions';
import './SignupShifts.css';

// Parent props come from VisitorSignupFields (src/app/auth/components/signup/VisitorSignupFields/VisitorSignupFields.jsx).
export function SignupShifts({ timeSlots, updateTimeSlots }) {
  const addSlot = () =>
    updateTimeSlots([...timeSlots, { id: Date.now(), label: '', from: '07:00', to: '08:00', days: [...DAYS] }]);
  const removeSlot = (id) => updateTimeSlots(timeSlots.filter((s) => s.id !== id));
  const patchSlot = (id, field, val) => updateTimeSlots(timeSlots.map((s) => (s.id === id ? { ...s, [field]: val } : s)));
  const setSlotDays = (id, days) => updateTimeSlots(timeSlots.map((s) => (s.id === id ? { ...s, days } : s)));
  const toggleDay = (id, day) =>
    updateTimeSlots(
      timeSlots.map((s) => {
        if (s.id !== id) return s;
        const days = s.days.includes(day) ? s.days.filter((d) => d !== day) : [...s.days, day];
        return { ...s, days: DAYS.filter((d) => days.includes(d)) };
      }),
    );

  return (
    <div className="signup-shifts-panel">
      {/* Child props go to SectionLabel (src/app/auth/components/signup/SignupFields/SignupFields.jsx). */}
      <SectionLabel>Service Time Slots *</SectionLabel>
      <p className="signup-shifts-text">
        Set the days and the time windows when you provide service. Residents can only request days you cover.
      </p>

      <div className="signup-shifts-panel-2">
        {timeSlots.map((slot, idx) => (
          // Child props go to motion.div (motion/react).
          <motion.div
            key={slot.id}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            className="signup-shifts-panel-3"
          >
            <div className="signup-shifts-row">
              <div className="signup-shifts-row-2">
                <span className="signup-shifts-label">{idx + 1}</span>
              </div>
              <div className="signup-shifts-panel-4">
                <label className="signup-shifts-shift-name-label">Shift name *</label>
                <input
                  type="text"
                  value={slot.label}
                  onChange={(e) => patchSlot(slot.id, 'label', e.target.value)}
                  placeholder="e.g. Morning Route"
                  className="signup-shifts-text-field"
                />
              </div>
              {timeSlots.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeSlot(slot.id)}
                  className="signup-shifts-button"
                >
                  {/* Child props go to X (lucide-react). */}
                  <X className="signup-shifts-size-x" />
                </button>
              )}
            </div>

            <div className="signup-shifts-row-3">
              <div className="signup-shifts-panel-5">
                {/* Child props go to Clock (lucide-react). */}
                <Clock className="signup-shifts-size-clock" />
                <input
                  type="time"
                  value={slot.from}
                  onChange={(e) => patchSlot(slot.id, 'from', e.target.value)}
                  className="signup-shifts-time-field"
                />
              </div>

              <span className="signup-shifts-to-label">to</span>

              <div className="signup-shifts-panel-5">
                {/* Child props go to Clock (lucide-react). */}
                <Clock className="signup-shifts-size-clock" />
                <input
                  type="time"
                  value={slot.to}
                  onChange={(e) => patchSlot(slot.id, 'to', e.target.value)}
                  className="signup-shifts-time-field"
                />
              </div>
            </div>

            <div className="signup-shifts-panel-6">
              <div className="signup-shifts-row-4">
                <label className="signup-shifts-service-days-label">Service days *</label>
                <div className="signup-shifts-row-5">
                  <button
                    type="button"
                    onClick={() => setSlotDays(slot.id, [...DAYS])}
                    className="signup-shifts-button-2"
                  >
                    Every day
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlotDays(slot.id, DAYS.slice(0, 5))}
                    className="signup-shifts-button-2"
                  >
                    Mon–Fri
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlotDays(slot.id, DAYS.slice(5))}
                    className="signup-shifts-button-2"
                  >
                    Weekend
                  </button>
                </div>
              </div>
              <div className="signup-shifts-grid">
                {DAYS.map((day) => {
                  const on = slot.days.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(slot.id, day)}
                      className={`signup-shifts-button-3 ${on ? 'signup-shifts-button-on' : 'signup-shifts-button-not-on'}`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
              {slot.days.length === 0 && <p className="signup-shifts-select-at-least-one-day-text">Select at least one day.</p>}
            </div>
          </motion.div>
        ))}
      </div>

      <button
        type="button"
        onClick={addSlot}
        className="signup-shifts-button-4"
      >
        {/* Child props go to Plus (lucide-react). */}
        <Plus className="signup-shifts-size-plus" />
        Add Time Slot
      </button>
    </div>
  );
}
