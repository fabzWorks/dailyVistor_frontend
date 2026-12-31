'use client';
import { useEffect, useState } from 'react';
import axios from '../../../lib/axios';

export const holidayStyle = { background: '#f59e0b', color: '#000' };

export function useHolidayDates(subscriptionId) {
  const [dates, setDates] = useState([]);
  useEffect(() => {
    if (subscriptionId) axios.get(`/community/holiday-dates/${subscriptionId}`).then(setDates).catch(() => setDates([]));
  }, [subscriptionId]);
  return new Set(dates);
}
