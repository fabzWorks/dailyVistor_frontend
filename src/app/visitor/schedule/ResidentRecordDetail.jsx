import { projectNow } from '../../../lib/projectClock';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Phone,
  MessageSquare,
  User,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  X as XIcon,
} from 'lucide-react';
import { MOCK_ATTENDANCE } from '../../../lib/mock';
import { deliveryDateKey } from '../../../lib/deliveryTime';
import { monthlyAttendance, monthlyPayment } from '../../../lib/apiHelpers';
import axios from '../../../lib/axios';
import { SubscriptionPayments } from '@/global/components';

import { toast } from 'sonner';
import { motion } from 'motion/react';
import './ResidentRecordDetail.css';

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

// Parent props come from VisitorApp (src/app/visitor/page.jsx).
export const ResidentRecordDetail = ({ subscription, providerUserId, visitorName, averageRating = 0, ratingCount = 0, onBack, onPaymentUpdated }) => {
  const today = projectNow();
  const [pickedMonth, setPickedMonth] = React.useState(null);
  const calendarDate = pickedMonth ?? today;
  const calYear = calendarDate.getFullYear();
  const calMonth = calendarDate.getMonth();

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

  const todayKey = deliveryDateKey(today);
  const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-`;
  const recordMap = useMemo(() => {
    const map = new Map();
    for (const record of activityRecords) {
      if (!record.date.startsWith(monthPrefix) || record.date > todayKey) continue;
      if (record.status === 'Present' || record.status === 'Late') map.set(record.date, 'present');
      if (record.status === 'Absent') map.set(record.date, 'absent');
      if (record.status === 'OutOfStation') map.set(record.date, 'outofstation');
    }
    return map;
  }, [activityRecords, monthPrefix, todayKey]);
  const statuses = [...recordMap.values()];
  const presentCount = statuses.filter((status) => status === 'present').length;
  const absentCount = statuses.filter((status) => status === 'absent').length;
  const oosCount = statuses.filter((status) => status === 'outofstation').length;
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
    const dateStr = `${monthPrefix}${String(d).padStart(2, '0')}`;
    const status = recordMap.get(dateStr) ?? (dateStr === todayKey ? 'today' : undefined);
    calendarCells.push({ day: d, status, dateStr });
  }

  const handleCall = () => toast.info(`Calling ${subscription.residentName}...`);
  const handleMessage = () => toast.info(`Opening chat with ${subscription.residentName}...`);

  const prevMonth = () => setPickedMonth(new Date(calYear, calMonth - 1, 1));
  const nextMonth = () => setPickedMonth(new Date(calYear, calMonth + 1, 1));

  const getDayCell = (cell) => {
    if (!cell.day) return <div key={cell.dateStr} />;

    const isToday = cell.dateStr === todayKey;
    const isPresent = cell.status === 'present';
    const isAbsent = cell.status === 'absent';
    const styles = {
      today: 'resident-record-detail-styles-today',
      present: 'resident-record-detail-styles-present',
      absent: 'resident-record-detail-styles-absent',
      outofstation: 'resident-record-detail-styles-out-of-station',
    };

    return (
      <div
        key={cell.dateStr}
        aria-current={isToday ? 'date' : undefined}
        aria-label={`${cell.dateStr}${cell.status ? ` ${cell.status === 'outofstation' ? 'Out of Station' : cell.status}` : ''}`}
        className={`resident-record-detail-row ${styles[cell.status] || 'resident-record-detail-panel'}`}
      >
        <span>{cell.day}</span>
        {isPresent && /* Child props go to CheckCircle2 (lucide-react). */ <CheckCircle2 className="resident-record-detail-size-checkcircle2" />}
        {isAbsent && /* Child props go to X (lucide-react). */ <XIcon className="resident-record-detail-size-xicon" />}
      </div>
    );
  };

  return (
    <div className="resident-record-detail-panel-2">
      <div className="resident-record-detail-panel-3">
        <div className="resident-record-detail-row-2">
          <button
            onClick={onBack}
            className="resident-record-detail-button"
          >
            {/* Child props go to ArrowLeft (lucide-react). */}
            <ArrowLeft className="resident-record-detail-size-arrowleft" />
          </button>
          <div className="resident-record-detail-panel-4">
            <h1 className="resident-record-detail-resident-record-title">Resident Record</h1>
            <p className="resident-record-detail-text">{subscription.serviceType}</p>
            <p className="resident-record-detail-provider-rating">
              {visitorName || 'Visitor'} · ★ {ratingCount ? `${Number(averageRating).toFixed(1)} / 5 average` : 'No ratings yet'}
            </p>
          </div>
          <div className="resident-record-detail-row-3">
            <button
              onClick={handleMessage}
              className="resident-record-detail-button"
            >
              {/* Child props go to MessageSquare (lucide-react). */}
              <MessageSquare className="resident-record-detail-size-arrowleft" />
            </button>
            <button
              onClick={handleCall}
              className="resident-record-detail-button"
            >
              {/* Child props go to Phone (lucide-react). */}
              <Phone className="resident-record-detail-size-arrowleft" />
            </button>
          </div>
        </div>

        <div className="resident-record-detail-panel-5">
          <div className="resident-record-detail-row-4">
            <div className="resident-record-detail-row-5">
              {/* Child props go to User (lucide-react). */}
              <User className="resident-record-detail-size-user" />
            </div>
            <div className="resident-record-detail-panel-6">
              <h3 className="resident-record-detail-heading">{subscription.residentName}</h3>
              <div className="resident-record-detail-row-6">
                {/* Child props go to Clock (lucide-react). */}
                <Clock className="resident-record-detail-size-clock" />
                <span className="resident-record-detail-text">{subscription.visitTime}</span>
              </div>
              <p className="resident-record-detail-text-2">{subscription.residentAddress}</p>
              <p className="resident-record-detail-active-since-text">
                Active since{' '}
                {new Date(subscription.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="resident-record-detail-panel-7">
        {/* Child props go to motion.div (motion/react). */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="resident-record-detail-panel-8"
        >
          <h3 className="resident-record-detail-attendance-summary-heading">
            {/* Child props go to Calendar (lucide-react). */}
            <CalendarIcon className="resident-record-detail-size-calendaricon" />
            Attendance Summary
          </h3>
          <div className="resident-record-detail-grid">
            <div className="resident-record-detail-column">
              <span className="resident-record-detail-label">{presentCount}</span>
              <span className="resident-record-detail-present-label">Present</span>
            </div>
            <div className="resident-record-detail-column-2">
              <span className="resident-record-detail-label-2">{absentCount}</span>
              <span className="resident-record-detail-absent-label">Absent</span>
            </div>
            <div className="resident-record-detail-column resident-record-detail-styles-out-of-station">
              <strong>{oosCount}</strong>
              <span>Out of Station</span>
            </div>

          </div>
        </motion.div>

        {/* Child props go to motion.div (motion/react). */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="resident-record-detail-panel-8"
        >
          <div className="resident-record-detail-row-7">
            <h3 className="resident-record-detail-attendance-heading">Attendance</h3>
            <div className="resident-record-detail-row-8">
              <button
                onClick={prevMonth}
                className="resident-record-detail-button-2"
              >
                {/* Child props go to ChevronLeft (lucide-react). */}
                <ChevronLeft className="resident-record-detail-size-calendaricon" />
              </button>
              <span className="resident-record-detail-label-3">
                {MONTH_NAMES[calMonth]} {calYear}
              </span>
              <button
                onClick={nextMonth}
                className="resident-record-detail-button-2"
              >
                {/* Child props go to ChevronRight (lucide-react). */}
                <ChevronRight className="resident-record-detail-size-calendaricon" />
              </button>
            </div>
          </div>

          <div className="resident-record-detail-grid-2">
            {DAY_LABELS.map((label, i) => (
              <div key={i} className="resident-record-detail-panel-9">
                {label}
              </div>
            ))}
          </div>

          <div className="resident-record-detail-grid-3">
            {calendarCells.map((cell, i) => (cell.day === null ? <div key={`empty-${i}`} /> : getDayCell(cell)))}
          </div>

          <div className="resident-record-detail-row-9">
            <div className="resident-record-detail-row-10">
              <div className="resident-record-detail-panel-10" />
              <span className="resident-record-detail-present-label-2">Present</span>
            </div>
            <div className="resident-record-detail-row-10">
              <div className="resident-record-detail-panel-11" />
              <span className="resident-record-detail-present-label-2">Absent</span>
            </div>
            <div className="resident-record-detail-row-10">
              <div className="resident-record-detail-panel-10 resident-record-detail-styles-out-of-station" />
              <span className="resident-record-detail-present-label-2">Out of Station</span>
            </div>

            <div className="resident-record-detail-row-10">
              <div className="resident-record-detail-panel-12" />
              <span className="resident-record-detail-present-label-2">Today</span>
            </div>
          </div>
        </motion.div>

        {/* Child props go to motion.div (motion/react). */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="resident-record-detail-panel-8"
        >
          <h3 className="resident-record-detail-calendar-month-estimate-heading">Calendar-month estimate</h3>

          <div className="resident-record-detail-panel-13">
            <div className="resident-record-detail-row-11">
              <span className="resident-record-detail-present-days-label">Billable Days</span>
              <span className="resident-record-detail-label-4">{billableDays}</span>
            </div>
            <div className="resident-record-detail-row-12">
              <span className="resident-record-detail-present-days-label">Daily Rate</span>
              <span className="resident-record-detail-label-5">
                {dailyRate > 0 ? `Rs. ${dailyRate.toLocaleString('en-PK')}` : 'Price not set'}
              </span>
            </div>

            <div className="resident-record-detail-panel-14">
              <div className="resident-record-detail-row-13">
                <div>
                  <p className="resident-record-detail-text-3">
                    {billableDays} × {dailyRate > 0 ? `Rs. ${dailyRate.toLocaleString('en-PK')}` : 'Price not set'}
                  </p>
                  <p className="resident-record-detail-total-payment-text">Total Payment</p>
                </div>
                <div className="resident-record-detail-panel-15">
                  <span className="resident-record-detail-rs-label">Rs. {totalPayment.toLocaleString('en-PK')}</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {live && /* Child props go to SubscriptionPayments (src/global/components/SubscriptionPayments/SubscriptionPayments.jsx). */ <SubscriptionPayments key={subscription.id} subscriptionId={subscription.id} providerUserId={providerUserId} onUpdated={onPaymentUpdated} visitor />}

        {/* Child props go to motion.div (motion/react). */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <div className="resident-record-detail-panel-16">
            <div className="resident-record-detail-row-14">
              {/* Child props go to Calendar (lucide-react). */}
              <CalendarIcon className="resident-record-detail-size-calendaricon-2" />
              <span className="resident-record-detail-present-label-2">Schedule</span>
            </div>
            <div className="resident-record-detail-panel-17">{subscription.schedule?.replace(/,\s*/g, ', ')}</div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

