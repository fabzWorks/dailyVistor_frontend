import React from 'react';
import { User, Mail, Lock, Eye, EyeOff, Phone } from 'lucide-react';
import { SectionLabel, inputClass } from '../SignupFields/SignupFields';
import './PersonalInformation.css';

// Parent props come from UnifiedSignup (src/app/auth/components/signup/UnifiedSignup.jsx).
export function PersonalInformation({ form, patch }) {
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmation, setShowConfirmation] = React.useState(false);

  const genders = ['Male', 'Female', 'Other'];

  return (
    <div className="personal-information-panel">
      {/* Child props go to SectionLabel (src/app/auth/components/signup/SignupFields/SignupFields.jsx). */}
      <SectionLabel>Personal Information</SectionLabel>

      <div>
        <label className="personal-information-full-name-label">Full Name</label>
        <div className="personal-information-panel-2">
          {/* Child props go to User (lucide-react). */}
          <User className="personal-information-size-user" />
          <input
            type="text"
            value={form.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder="Your full name"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="personal-information-full-name-label">Email Address</label>
        <div className="personal-information-panel-2">
          {/* Child props go to Mail (lucide-react). */}
          <Mail className="personal-information-size-user" />
          <input
            type="email"
            value={form.email}
            onChange={(e) => patch({ email: e.target.value })}
            placeholder="you@email.com"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="personal-information-full-name-label">Password</label>
        <div className="personal-information-panel-2">
          {/* Child props go to Lock (lucide-react). */}
          <Lock className="personal-information-size-user" />
          <input
            type={showPassword ? 'text' : 'password'}
            value={form.password}
            onChange={(e) => patch({ password: e.target.value })}
            placeholder="Min. 8 characters"
            className={`${inputClass} personal-information-field`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((p) => !p)}
            className="personal-information-button"
          >
            {showPassword ? /* Child props go to EyeOff (lucide-react). */ <EyeOff className="personal-information-size-eyeoff" /> : /* Child props go to Eye (lucide-react). */ <Eye className="personal-information-size-eyeoff" />}
          </button>
        </div>
      </div>

      <div>
        <label className="personal-information-full-name-label">Confirm Password</label>
        <div className="personal-information-panel-2">
          {/* Child props go to Lock (lucide-react). */}
          <Lock className="personal-information-size-user" />
          <input
            type={showConfirmation ? 'text' : 'password'}
            value={form.confirmPassword}
            onChange={(e) => patch({ confirmPassword: e.target.value })}
            placeholder="Repeat password"
            className={`${inputClass} personal-information-field`}
          />
          <button
            type="button"
            onClick={() => setShowConfirmation((p) => !p)}
            className="personal-information-button"
          >
            {showConfirmation ? /* Child props go to EyeOff (lucide-react). */ <EyeOff className="personal-information-size-eyeoff" /> : /* Child props go to Eye (lucide-react). */ <Eye className="personal-information-size-eyeoff" />}
          </button>
        </div>
      </div>

      <div>
        <label className="personal-information-full-name-label">Gender</label>
        <div className="personal-information-row">
          {genders.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => patch({ gender: g })}
              className={`personal-information-button-2 ${form.gender === g ? 'personal-information-button-3' : 'personal-information-button-4'}`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="personal-information-full-name-label">Contact Number</label>
        <div className="personal-information-panel-2">
          {/* Child props go to Phone (lucide-react). */}
          <Phone className="personal-information-size-user" />
          <input
            type="tel"
            value={form.contact}
            onChange={(e) => patch({ contact: e.target.value })}
            placeholder="0300-1234567"
            className={inputClass}
          />
        </div>
      </div>
    </div>
  );
}
