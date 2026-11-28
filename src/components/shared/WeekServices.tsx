'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, MapPin, User } from 'lucide-react';
import type { Subscription, ScheduleGroupInfo } from '../../data/mock';
import { expandDays } from '../../lib/communityMappers';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "06:00" / "06:00:00" / "6:00 AM" -> "06:00 AM" */
function to12(value: string): string {
  if (/am|pm/i.test(value)) return value.toUpperCase();
  const m = value.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return value;
  const h = Number(m[1]);
  return `${pad(h % 12 || 12)}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
}
function minutes(value: string): number {
  const m = value.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return 0;
  let h = Number(m[1]);
  const p = m[3]?.toUpperCase();
  if (p === 'PM' && h !== 12) h += 12;
  if (p === 'AM' && h === 12) h = 0;
  return h * 60 + Number(m[2]);
}
function mondayOf(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

interface Props {
  subscriptions: Subscription[];
  /** 'provider' -> the card shows the RESIDENT's name; 'resident' -> the card shows the SERVICE PROVIDER's name */
  viewer: 'provider' | 'resident';
  /** optional small label per subscription id (e.g. "Paused - out of station") */
  badges?: Record<string, string | undefined>;
  onOpen?: (sub: Subscription) => void;
}

/**
 * Mon..Sun buttons (with the real date of that day). Tap a day -> every service of that day with
 * the exact date, the exact time window, the real name, address and what is ordered.
 */
export const WeekServices: React.FC<Props> = ({ subscriptions, viewer, badges = {}, onOpen }) => {
  const [weekStart, setWeekStart] = useState<Date>(() => mondayOf(new Date()));
  const [selected, setSelected] = useState<number>(() => (new Date().getDay() + 6) % 7);   // 0 = Mon

  const dates = useMemo(() => WEEK.map((_, i) => { const d = new Date(weekStart); d.setDate(d.getDate() + i); return d; }), [weekStart]);

  const servicesOn = (index: number) => {
    const dayName = WEEK[index];
    const dateKey = ymd(dates[index]);
    return subscriptions
      .filter(s => s.status === 'Active')
      .flatMap(s => {
        const groups: ScheduleGroupInfo[] = s.groups && s.groups.length
          ? s.groups.filter(g => g.days.includes(dayName))
          : (expandDays(s.schedule).includes(dayName) ? [{ days: [dayName], from: s.visitTime, to: s.visitEndTime, items: [] }] : []);
        return groups.map(g => ({ sub: s, group: g }));
      })
      .filter(({ sub }) => !sub.startDate || sub.startDate <= dateKey)          // not before the service really started
      .sort((a, b) => minutes(a.group.from) - minutes(b.group.from));
  };

  const list = servicesOn(selected);
  const sel = dates[selected];
  const todayKey = ymd(new Date());
  const rangeLabel = `${dates[0].getDate()} ${MONTHS[dates[0].getMonth()].slice(0, 3)} – ${dates[6].getDate()} ${MONTHS[dates[6].getMonth()].slice(0, 3)} ${dates[6].getFullYear()}`;
  const shiftWeek = (delta: number) => setWeekStart(prev => { const d = new Date(prev); d.setDate(d.getDate() + delta * 7); return d; });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-slate-900">Weekly Schedule</h2>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => shiftWeek(-1)} className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Previous week"><ChevronLeft className="h-4 w-4 text-slate-600" /></button>
          <span className="text-xs font-semibold text-slate-600">{rangeLabel}</span>
          <button type="button" onClick={() => shiftWeek(1)} className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Next week"><ChevronRight className="h-4 w-4 text-slate-600" /></button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {WEEK.map((d, i) => {
          const on = i === selected;
          const isToday = ymd(dates[i]) === todayKey;
          const count = servicesOn(i).length;
          return (
            <button key={d} type="button" onClick={() => setSelected(i)}
              className={`rounded-xl border-2 py-2 text-center transition-all ${on ? 'border-teal-600 bg-teal-600 text-white shadow-sm' : isToday ? 'border-teal-300 bg-teal-50 text-slate-700' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300'}`}>
              <span className="block text-xs font-bold">{d}</span>
              <span className={`block text-[11px] font-semibold ${on ? 'text-teal-100' : 'text-slate-400'}`}>{dates[i].getDate()}</span>
              <span className={`mx-auto mt-0.5 block h-1.5 w-1.5 rounded-full ${count > 0 ? (on ? 'bg-white' : 'bg-teal-500') : 'bg-transparent'}`} />
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <p className="mb-3 text-sm font-bold text-slate-900">
          {FULL[selected]}, {sel.getDate()} {MONTHS[sel.getMonth()]} {sel.getFullYear()}
          {ymd(sel) === todayKey && <span className="ml-2 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700">Today</span>}
        </p>

        {list.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">No service on {FULL[selected]}.</p>
        ) : (
          <div className="space-y-2.5">
            {list.map(({ sub, group }, i) => {
              const name = viewer === 'provider' ? sub.residentName : sub.visitorName;
              const address = viewer === 'provider' ? sub.residentAddress : sub.providerAddress;
              const badge = badges[sub.id];
              return (
                <div key={`${sub.id}-${i}`} onClick={() => onOpen?.(sub)}
                  className={`rounded-xl border border-slate-100 p-3 ${onOpen ? 'cursor-pointer hover:border-teal-200' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{sub.serviceType}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-600"><User className="h-3.5 w-3.5 text-slate-400" />{name}</p>
                    </div>
                    <span className="flex flex-shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-700">
                      <Clock className="h-3 w-3" />{to12(group.from)} – {to12(group.to)}
                    </span>
                  </div>
                  {address && <p className="mt-1.5 flex items-start gap-1 text-xs text-slate-500"><MapPin className="mt-0.5 h-3 w-3 flex-shrink-0" />{address}</p>}
                  {group.items.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {group.items.map(it => (
                        <span key={it.productName} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">{it.productName} × {it.quantity}</span>
                      ))}
                    </div>
                  )}
                  {badge && <p className="mt-2 inline-block rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600">{badge}</p>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
