import { LogOut } from 'lucide-react';

export function VisitorLogoutButton({ onLogout }) {
  return (
    <button type="button" onClick={onLogout} className="visitor-profile-sign-out-button">
      <LogOut className="visitor-profile-icon" />
      Sign Out
    </button>
  );
}
