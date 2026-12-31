import './SignupFields.css';

export const inputClass =
  'signup-fields-input';

// Parent props come from UnifiedSignup (src/app/auth/components/signup/UnifiedSignup.jsx), PersonalInformation (src/app/auth/components/signup/PersonalInformation/PersonalInformation.jsx), SignupShifts (src/app/auth/components/signup/SignupShifts/SignupShifts.jsx), VisitorSignupFields (src/app/auth/components/signup/VisitorSignupFields/VisitorSignupFields.jsx).
export function SectionLabel({ children }) {
  return (
    <div className="signup-fields-row">
      <div className="signup-fields-panel" />
      <span className="signup-fields-label">{children}</span>
    </div>
  );
}
