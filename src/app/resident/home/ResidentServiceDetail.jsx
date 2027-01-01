import { useEffect, useMemo, useState } from 'react';
import { deliveryDateKey } from '@/lib/deliveryTime';
import { projectNow } from '@/lib/projectClock';
import { acceptedChangesOn } from '@/lib/serviceDayChanges';
import axios from '@/lib/axios';
import { toast } from 'sonner';
import { Initials, SubscriptionPayments } from '@/global/components';
import { AlertTriangle, ArrowLeft, Calendar as CalendarIcon, CheckCircle2, ChevronLeft, ChevronRight, Clock, MessageSquare, Phone, X as XIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MOCK_ATTENDANCE } from '@/lib/mock';
import { monthlyAttendance, monthlyPayment } from '@/lib/apiHelpers';
import { ExtraServiceRequest } from '../schedule/ExtraServiceRequest';
import './ResidentHomeDeliveries.css';
const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}
function getFirstDayOfMonth(year, month) {
  return new Date(year, month, 1).getDay();
}

const SERVICE_VARIANTS = {
  'Milk Delivery': {
    units: ['L', 'Â½L'],
    variants: ['Full Cream', 'Low Fat', 'Skimmed'],
    defaultQty: 1,
    defaultUnit: 'L',
    defaultVariant: 'Full Cream',
  },
  Newspaper: {
    units: ['copy'],
    variants: ['Dawn', 'The News', 'Jang', 'Express', 'Tribune'],
    defaultQty: 1,
    defaultUnit: 'copy',
    defaultVariant: 'Dawn',
  },
  'Garbage Collection': {
    units: ['visit'],
    variants: ['Standard', 'Heavy Load'],
    defaultQty: 1,
    defaultUnit: 'visit',
    defaultVariant: 'Standard',
  },
};

function getServiceConfig(serviceType) {
  return (
    SERVICE_VARIANTS[serviceType] ?? {
      units: ['unit'],
      variants: ['Standard'],
      defaultQty: 1,
      defaultUnit: 'unit',
      defaultVariant: 'Standard',
    }
  );
}

// Parent props come from ResidentApp (src/app/resident/page.jsx).
export const ServiceDetailScreen = ({ subscription, residentId, serviceDayChanges = [], onBack, onPaymentUpdated }) => {
  const today = projectNow();
  const [pickedMonth, setPickedMonth] = useState(null);
  const calendarDate = pickedMonth ?? today;
  const calYear = calendarDate.getFullYear();
  const calMonth = calendarDate.getMonth();
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState(null);
  const cfg = getServiceConfig(subscription.serviceType);
  const upcoming = selectedDate && selectedDate > deliveryDateKey(today);
  const acceptedChange = acceptedChangesOn(serviceDayChanges, selectedDate).get(String(subscription.id));

  const subscriptionId = subscription.id;
  const id = Number(subscriptionId);
  const live = Number.isFinite(id) && id > 0;
  const [liveRecords, setRecords] = useState([]);
  const [billing, setBilling] = useState(null);

  useEffect(function refreshMonthlyBill() {
    if (!live) return;
    let cancelled = false;
    const monthNumber = calMonth + 1;
    const billingMonth = `${calYear}-${String(monthNumber).padStart(2, '0')}`;

    async function loadBilling() {
      try {
        const [attendanceResult, paymentResult] = await Promise.allSettled([
          axios.get(`/attendance/subscription/${id}`, { params: { year: calYear, month: monthNumber } }),
          axios.get(`/payments/subscription/${id}`, { params: { billingMonth } }),
        ]);
        const attendance = attendanceResult.status === 'fulfilled' ? attendanceResult.value : [];
        const payment = paymentResult.status === 'fulfilled' ? paymentResult.value : null;
        if (cancelled) return;
        setRecords(monthlyAttendance(attendance, subscriptionId));
        setBilling(monthlyPayment(payment));
      } catch {
        if (!cancelled) {
          setRecords([]);
          setBilling(null);
        }
      }
    }
    void loadBilling();
    const timer = window.setInterval(loadBilling, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [id, live, calYear, calMonth, subscriptionId]);
  const activityRecords = live ? liveRecords : MOCK_ATTENDANCE.filter((a) => a.subscriptionId === subscription.id);
  const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-`;
  const todayKey = deliveryDateKey(today);

  const recordMap = useMemo(() => {
    const map = {};
    activityRecords.forEach((r) => {
      if (r.date.startsWith(monthPrefix) && r.date <= todayKey) map[r.date] = r.status;
    });
    return map;
  }, [activityRecords, monthPrefix, todayKey]);

  const statuses = Object.values(recordMap);
  const presentCount = statuses.filter((status) => status === 'Present' || status === 'Late').length;
  const absentCount = statuses.filter((status) => status === 'Absent').length;
  const oosCount = statuses.filter((status) => status === 'OutOfStation').length;
  const dailyRate = live ? (billing?.dailyRate ?? 0) : 200;
  const billableDays = live ? (billing?.presentDays ?? 0) : presentCount;
  const totalPayment = live ? (billing?.totalAmount ?? 0) : presentCount * dailyRate;

  const daysInMonth = getDaysInMonth(calYear, calMonth);
  const firstDay = getFirstDayOfMonth(calYear, calMonth);

  const calendarCells = [];

  for (let i = 0; i < firstDay; i++) {
    calendarCells.push({ day: null, status: 'empty', dateStr: '' });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const month = String(calMonth + 1).padStart(2, '0');
    const dayStr = String(d).padStart(2, '0');
    const dateStr = `${calYear}-${month}-${dayStr}`;
    const cellDate = new Date(calYear, calMonth, d);
    const rawStatus = recordMap[dateStr];

    let status;
    if (cellDate > today) {
      status = 'future';
    } else if (rawStatus === 'Present' || rawStatus === 'Late') {
      status = 'present';
    } else if (rawStatus === 'Absent') {
      status = 'absent';
    } else if (rawStatus === 'OutOfStation') {
      status = 'outofstation';
    } else if (dateStr === todayKey) {
      status = 'today';
    } else {
      status = 'future';
    }

    calendarCells.push({ day: d, status, dateStr });
  }

  const prevMonth = () => setPickedMonth(new Date(calYear, calMonth - 1, 1));
  const nextMonth = () => setPickedMonth(new Date(calYear, calMonth + 1, 1));

  const handleChat = () => toast.info(`Opening chat with ${subscription.visitorName}...`);
  const handleCall = () => toast.info(`Calling ${subscription.visitorName}...`);
  const handleDayClick = (cell) => {
    if (!cell.day || cell.status === 'empty') return;
    if (selectedDate === cell.dateStr) {
      setSelectedDate(null);
      setSelectedStatus(null);
      return;
    }
    setSelectedDate(cell.dateStr);
    setSelectedStatus(cell.status);
  };

  const getDayCell = (cell) => {
    if (!cell.day) return <div key={`e-${cell.dateStr}`} />;

    const isToday = cell.status === 'today';
    const isPresent = cell.status === 'present';
    const isAbsent = cell.status === 'absent';
    const isOos = cell.status === 'outofstation';
    const isFuture = cell.status === 'future';
    const isSelected = selectedDate === cell.dateStr;

    let bgClass = '';
    let textClass = 'service-detail-screen-text';
    let ringClass = '';
    let icon = null;

    if (isSelected) {
      bgClass = 'service-detail-screen-getdaycell';
      textClass = 'service-detail-screen-getdaycell-2';
      ringClass = 'service-detail-screen-getdaycell-3';
    } else if (isToday) {
      bgClass = 'service-detail-screen-getdaycell-4';
      textClass = 'service-detail-screen-getdaycell-2';
      ringClass = 'service-detail-screen-getdaycell-5';
    } else if (isPresent) {
      bgClass = 'service-detail-screen-getdaycell-6';
      textClass = 'service-detail-screen-getdaycell-7';
      icon = /* Child props go to CheckCircle2 (lucide-react). */ <CheckCircle2 className="service-detail-screen-size-checkcircle2" />;
    } else if (isAbsent) {
      bgClass = 'service-detail-screen-getdaycell-8';
      textClass = 'service-detail-screen-getdaycell-9';
      icon = /* Child props go to X (lucide-react). */ <XIcon className="service-detail-screen-size-xicon" />;
    } else if (isOos) {
      bgClass = 'service-detail-screen-getdaycell-10';
      textClass = 'service-detail-screen-getdaycell-11';
    } else if (isFuture) {
      bgClass = 'service-detail-screen-getdaycell-12';
      textClass = 'service-detail-screen-getdaycell-13';
    }

    return (
      <button
        key={cell.dateStr}
        type="button"
        onClick={() => handleDayClick(cell)}
        className={`service-detail-screen-button ${bgClass} ${textClass} ${ringClass} ${!isSelected && !isToday ? 'service-detail-screen-button-2' : ''}`}
      >
        <span>{cell.day}</span>
        {icon}
        {isOos && !isSelected && <div className="service-detail-screen-panel" />}
      </button>
    );
  };

  return (
    <div className="service-detail-screen-panel-2">
      <div className="service-detail-screen-panel-3">
        <div className="service-detail-screen-row">
          <button
            onClick={onBack}
            className="service-detail-screen-button-3"
          >
            {/* Child props go to ArrowLeft (lucide-react). */}
            <ArrowLeft className="service-detail-screen-size-arrowleft" />
          </button>
          <div className="service-detail-screen-panel-4">
            <h1 className="service-detail-screen-service-provider-record-title">Service Provider Record</h1>
            <p className="service-detail-screen-text-2">{subscription.serviceType}</p>
          </div>
          <div className="service-detail-screen-row-2">
            <button
              onClick={handleChat}
              className="service-detail-screen-button-3"
            >
              {/* Child props go to MessageSquare (lucide-react). */}
              <MessageSquare className="service-detail-screen-size-arrowleft" />
            </button>
            <button
              onClick={handleCall}
              className="service-detail-screen-button-3"
            >
              {/* Child props go to Phone (lucide-react). */}
              <Phone className="service-detail-screen-size-arrowleft" />
            </button>
          </div>
        </div>

        <div className="service-detail-screen-panel-5">
          <div className="service-detail-screen-row-3">
            {/* Child props go to Initials (src/global/components/common/common.jsx). */}
            <Initials
              name={subscription.visitorName}
              className="service-detail-screen-size-initials"
            />
            <div className="service-detail-screen-panel-6">
              <h3 className="service-detail-screen-heading">{subscription.visitorName}</h3>
              {subscription.visitorRatingCount > 0 && <p className="service-detail-screen-provider-rating">★ {subscription.visitorRating.toFixed(1)} / 5 average · {subscription.visitorRatingCount} ratings</p>}
              <div className="service-detail-screen-row-4">
                {/* Child props go to Clock (lucide-react). */}
                <Clock className="service-detail-screen-size-clock" />
                <span className="service-detail-screen-text-2">
                  {subscription.visitTime} â€“ {subscription.visitEndTime}
                </span>
              </div>
              <p className="service-detail-screen-text-3">{subscription.residentAddress}</p>
              <p className="service-detail-screen-active-since-text">
                Active since{' '}
                {new Date(subscription.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="service-detail-screen-panel-7">
        {/* Child props go to motion.div (motion/react). */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="service-detail-screen-panel-8"
        >
          <h3 className="service-detail-screen-attendance-summary-heading">
            {/* Child props go to Calendar (lucide-react). */}
            <CalendarIcon className="service-detail-screen-size-calendaricon" />
            Attendance Summary
          </h3>
          <div className="service-detail-screen-grid">
            <div className="service-detail-screen-column">
              <span className="service-detail-screen-label">{presentCount}</span>
              <span className="service-detail-screen-present-label">Present</span>
            </div>
            <div className="service-detail-screen-column-2">
              <span className="service-detail-screen-label-2">{absentCount}</span>
              <span className="service-detail-screen-absent-label">Absent</span>
            </div>
            <div className="service-detail-screen-column-3">
              <span className="service-detail-screen-label-3">{oosCount}</span>
              <span className="service-detail-screen-out-of-station-label">Out of Station</span>
            </div>
          </div>
        </motion.div>

        {/* Child props go to motion.div (motion/react). */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="service-detail-screen-panel-8"
        >
          <div className="service-detail-screen-row-5">
            <h3 className="service-detail-screen-attendance-heading">Attendance</h3>
            <div className="service-detail-screen-row-6">
              <button
                onClick={prevMonth}
                className="service-detail-screen-button-4"
              >
                {/* Child props go to ChevronLeft (lucide-react). */}
                <ChevronLeft className="service-detail-screen-size-calendaricon" />
              </button>
              <span className="service-detail-screen-label-4">
                {MONTH_NAMES[calMonth]} {calYear}
              </span>
              <button
                onClick={nextMonth}
                className="service-detail-screen-button-4"
              >
                {/* Child props go to ChevronRight (lucide-react). */}
                <ChevronRight className="service-detail-screen-size-calendaricon" />
              </button>
            </div>
          </div>

          <div className="service-detail-screen-grid-2">
            {DAY_LABELS.map((label, i) => (
              <div key={i} className="service-detail-screen-panel-9">
                {label}
              </div>
            ))}
          </div>

          <div className="service-detail-screen-grid-3">
            {calendarCells.map((cell, i) => (cell.day === null ? <div key={`empty-${i}`} /> : getDayCell(cell)))}
          </div>

          <div className="service-detail-screen-row-7">
            {[
              { color: 'service-detail-screen-servicedetailscreen-color', label: 'Present' },
              { color: 'service-detail-screen-servicedetailscreen-color-2', label: 'Absent' },
              { color: 'service-detail-screen-servicedetailscreen-color-3', label: 'Out of Station' },
              { color: 'service-detail-screen-getdaycell-4', label: 'Today' },
            ].map(({ color, label }) => (
              <div key={label} className="service-detail-screen-row-8">
                <div className={`service-detail-screen-panel-10 ${color} service-detail-screen-panel-11`} />
                <span className="service-detail-screen-label-5">{label}</span>
              </div>
            ))}
          </div>

          {/* Child props go to AnimatePresence (motion/react). */}
          <AnimatePresence>
            {selectedDate && selectedStatus && (
              // Child props go to motion.div (motion/react).
              <motion.div
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: 'auto', marginTop: 16 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.22 }}
                className="service-detail-screen-panel-12"
              >
                <div className="service-detail-screen-row-9">
                  <p className="service-detail-screen-text-4">
                    {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(null);
                      setSelectedStatus(null);
                    }}
                    className="service-detail-screen-button-5"
                  >
                    {/* Child props go to X (lucide-react). */}
                    <XIcon className="service-detail-screen-size-xicon-2" />
                  </button>
                </div>

                {selectedStatus === 'present' && (
                  <div className="service-detail-screen-panel-13">
                    <div className="service-detail-screen-row-10">
                      {/* Child props go to CheckCircle2 (lucide-react). */}
                      <CheckCircle2 className="service-detail-screen-size-checkcircle2-2" />
                      <div className="service-detail-screen-panel-4">
                        <p className="service-detail-screen-text-5">{subscription.serviceType}</p>
                        <p className="service-detail-screen-text-6">
                          {subscription.visitorName} Â· {subscription.visitTime}
                        </p>
                      </div>
                      <span className="service-detail-screen-done-label">Done</span>
                    </div>
                    {!acceptedChange && <div className="service-detail-screen-grid-4">
                      <div className="service-detail-screen-panel-14">
                        <p className="service-detail-screen-quantity-text">Quantity</p>
                        <p className="service-detail-screen-1-text">1 {cfg.defaultUnit}</p>
                      </div>
                      <div className="service-detail-screen-panel-14">
                        <p className="service-detail-screen-quantity-text">Type</p>
                        <p className="service-detail-screen-1-text">{cfg.defaultVariant}</p>
                      </div>
                    </div>}
                  </div>
                )}

                {selectedStatus === 'absent' && (
                  <div className="service-detail-screen-row-11">
                    {/* Child props go to X (lucide-react). */}
                    <XIcon className="service-detail-screen-size-xicon-3" />
                    <div>
                      <p className="service-detail-screen-absent-text">{subscription.serviceType} â€” Absent</p>
                      <p className="service-detail-screen-did-not-show-up-text">{subscription.visitorName} did not show up</p>
                    </div>
                  </div>
                )}

                {selectedStatus === 'outofstation' && (
                  <div className="service-detail-screen-row-12">
                    {/* Child props go to AlertTriangle (lucide-react). */}
                    <AlertTriangle className="service-detail-screen-size-alerttriangle" />
                    <div>
                      <p className="service-detail-screen-out-of-station-text">Out of Station</p>
                      <p className="service-detail-screen-text-7">Service was redirected or paused this day</p>
                    </div>
                  </div>
                )}

                {selectedDate && live && residentId && (
                  <ExtraServiceRequest subscription={subscription} date={selectedDate} residentId={residentId} />
                )}
                {!upcoming && acceptedChange && (
                  <ul className="service-detail-screen-list">
                    {acceptedChange.items.map((item) => (
                      <li key={item.productId}>{item.productName} ? {item.quantity} {item.unit}</li>
                    ))}
                  </ul>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Child props go to motion.div (motion/react). */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="service-detail-screen-panel-8"
        >
          <h3 className="service-detail-screen-calendar-month-estimate-heading">Calendar-month estimate</h3>
          <div className="service-detail-screen-panel-15">
            <div className="service-detail-screen-row-13">
              <span className="service-detail-screen-present-days-label">Billable Days</span>
              <span className="service-detail-screen-label-6">{billableDays}</span>
            </div>
            <div className="service-detail-screen-row-14">
              <span className="service-detail-screen-present-days-label">Daily Rate</span>
              <span className="service-detail-screen-label-7">
                {dailyRate > 0 ? `Rs. ${dailyRate.toLocaleString('en-PK')}` : 'Price not set'}
              </span>
            </div>
            <div className="service-detail-screen-panel-16">
              <div className="service-detail-screen-row-15">
                <div>
                  <p className="service-detail-screen-text-8">
                    {billableDays} × {dailyRate > 0 ? `Rs. ${dailyRate.toLocaleString('en-PK')}` : 'Price not set'}
                  </p>
                  <p className="service-detail-screen-total-payment-text">Total Payment</p>
                </div>
                <span className="service-detail-screen-rs-label">Rs. {totalPayment.toLocaleString('en-PK')}</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Child props go to motion.div (motion/react). */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <div className="service-detail-screen-panel-17">
            <div className="service-detail-screen-row-16">
              {/* Child props go to Calendar (lucide-react). */}
              <CalendarIcon className="service-detail-screen-size-calendaricon-2" />
              <span className="service-detail-screen-label-5">Schedule</span>
            </div>
            <div className="service-detail-screen-panel-18">{subscription.schedule?.replace(/,\s*/g, ', ')}</div>
          </div>
        </motion.div>

        {live && /* Child props go to SubscriptionPayments (src/global/components/SubscriptionPayments/SubscriptionPayments.jsx). */ <SubscriptionPayments key={subscription.id} subscriptionId={subscription.id} onUpdated={onPaymentUpdated} />}
      </div>
    </div>
  );
};


