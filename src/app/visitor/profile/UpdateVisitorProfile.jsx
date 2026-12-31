import { EditProfile } from '@/global/components';

export function UpdateVisitorProfile({ sessionUser, onUserChange, onProfileChange, onClose }) {
  if (!sessionUser) return null;

  return (
    <EditProfile
      userId={sessionUser.userId}
      theme="teal"
      onClose={onClose}
      onSaved={(saved) => {
        onUserChange({ ...sessionUser, name: saved.name, email: saved.email });
        onProfileChange(saved);
      }}
    />
  );
}
