'use client';
import { useEffect, useState } from 'react';
import { api, pick } from './api';
import type { AttendanceRecord } from '../data/mock';

export interface BillingInfo { presentDays: number; dailyRate: number; totalAmount: number; status: string }

const toUiStatus = (raw: unknown): AttendanceRecord['status'] => {
  const s = String(raw ?? '').toUpperCase().replace(/[\s_-]/g, '');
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
export function useBilling(subscriptionId: string, year: number, month: number) {
  const id = Number(subscriptionId);
  const live = Number.isFinite(id) && id > 0;            // demo/mock ids ("dyn-...", "s1") have no database rows
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [billing, setBilling] = useState<BillingInfo | null>(null);

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    const load = async () => {
      try {
        const [att, pay] = await Promise.all([
          api<any[]>(`/api/attendance/subscription/${id}?year=${year}&month=${month + 1}`),
          api<any>(`/api/payments/subscription/${id}?billingMonth=${year}-${String(month + 1).padStart(2, '0')}`),
        ]);
        if (cancelled) return;
        setRecords((att || []).map(a => ({
          date: String(pick(a, 'attendanceDate', 'AttendanceDate') ?? '').slice(0, 10),
          status: toUiStatus(pick(a, 'status', 'Status')),
          subscriptionId: String(subscriptionId),
        })));
        setBilling({
          presentDays: Number(pick(pay, 'presentDays', 'PresentDays') ?? 0),
          dailyRate: Number(pick(pay, 'dailyRate', 'DailyRate') ?? 0),
          totalAmount: Number(pick(pay, 'totalAmount', 'TotalAmount') ?? 0),
          status: String(pick(pay, 'status', 'Status') ?? 'PENDING'),
        });
      } catch { if (!cancelled) { setRecords([]); setBilling(null); } }
    };
    void load();
    const timer = window.setInterval(load, 15000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [id, live, year, month, subscriptionId]);

  return { live, records, billing };
}
