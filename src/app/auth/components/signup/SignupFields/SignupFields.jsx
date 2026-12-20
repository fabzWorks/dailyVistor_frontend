import './SignupFields.css';

export const inputClass =
  'signup-fields-input';

export function SectionLabel({ children }) {
  return (
    <div className="signup-fields-row">
      <div className="signup-fields-panel" />
      <span className="signup-fields-label">{children}</span>
    </div>
  );
}
