'use client';
import { useEffect, useState } from 'react';
import { getSubscriptionAttendance, getSubscriptionAttendanceCalendar, getSubscriptionPayment } from '@/services/billingService';
import { pick } from '@/utils/apiHelpers';

const toUiStatus = (raw) => {
  const s = String(raw ?? '')
    .toUpperCase()
    .replace(/[\s_-]/g, '');
  if (s === 'PRESENT' || s === 'COMPLETED') return 'Present';
  if (s === 'LATE') return 'Late';
  if (s === 'OUTOFSTATION') return 'OutOfStation';
  return 'Absent';
};

/**
 * Real attendance + real bill of ONE subscription for ONE month, straight from the database.
 * The bill is calculated by the backend: every present day = that weekday's ordered items x the provider's own prices.
 * `year` / `month` : month is 0-based (Jan = 0) like JavaScript dates.
 */
export function useBilling(subscriptionId, year, month, { attendanceCalendar = false } = {}) {
  const id = Number(subscriptionId);
  const live = Number.isFinite(id) && id > 0; // demo/mock ids ("dyn-...", "s1") have no database rows
  const [records, setRecords] = useState([]);
  const [billing, setBilling] = useState(null);

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    const load = async () => {
      try {
        const getAttendance = attendanceCalendar ? getSubscriptionAttendanceCalendar : getSubscriptionAttendance;
        const [attendanceResult, paymentResult] = await Promise.allSettled([
          getAttendance(id, year, month + 1),
          getSubscriptionPayment(id, `${year}-${String(month + 1).padStart(2, '0')}`),
        ]);
        const att = attendanceResult.status === 'fulfilled' ? attendanceResult.value : [];
        const pay = paymentResult.status === 'fulfilled' ? paymentResult.value : null;
        if (cancelled) return;
        setRecords(
          (att || []).map((a) => ({
            date: String(pick(a, 'attendanceDate', 'AttendanceDate') ?? '').slice(0, 10),
            status: toUiStatus(pick(a, 'status', 'Status')),
            subscriptionId: String(subscriptionId),
          })),
        );
        setBilling(pay ? {
          presentDays: Number(pick(pay, 'presentDays', 'PresentDays') ?? 0),
          dailyRate: Number(pick(pay, 'dailyRate', 'DailyRate') ?? 0),
          totalAmount: Number(pick(pay, 'totalAmount', 'TotalAmount') ?? 0),
          status: String(pick(pay, 'status', 'Status') ?? 'PENDING'),
        } : null);
      } catch {
        if (!cancelled) {
          setRecords([]);
          setBilling(null);
        }
      }
    };
    void load();
    const timer = window.setInterval(load, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [id, live, year, month, subscriptionId, attendanceCalendar]);

  return { live, records, billing };
}
