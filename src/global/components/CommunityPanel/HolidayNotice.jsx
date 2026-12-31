'use client';
import { useEffect, useState } from 'react';
import axios from '../../../lib/axios';
import { readSession } from '../../../lib/session';

export function HolidayNotice() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    const userId = readSession()?.sessionUser?.userId;
    if (userId) axios.get(`/community/holidays/${userId}`).then(setRows).catch(() => {});
  }, []);
  return rows.map((h) => (
    <p key={h.id} style={{ padding: 12, margin: 8, border: '1px solid #f59e0b', borderRadius: 10 }}>
      Inactive due to holiday / event - {h.title}: {h.text}
    </p>
  ));
}
