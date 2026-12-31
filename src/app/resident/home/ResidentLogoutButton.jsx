import { LogOut } from 'lucide-react';

export function ResidentLogoutButton({ onLogout }) {
  return (
    <button type="button" onClick={onLogout} className="resident-profile-sign-out-button">
      <LogOut className="resident-profile-icon" />
      Sign Out
    </button>
  );
}
