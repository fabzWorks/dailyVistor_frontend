import { DeliveryActivity } from '@/global/components';
import './ResidentActivity.css';

export function ResidentActivity({ deliveries }) {
  return (
    <div className="resident-activity">
      <DeliveryActivity deliveries={deliveries} />
    </div>
  );
}
