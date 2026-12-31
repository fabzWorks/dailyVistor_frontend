import { AttendanceStatus } from '../schedule/AttendanceStatus';
import './ResidentActivity.css';

// Parent props come from ResidentApp (src/app/resident/page.jsx).
export function ResidentActivity({ deliveries }) {
  return (
    <div className="resident-activity">
      <AttendanceStatus deliveries={deliveries} />
    </div>
  );
}
