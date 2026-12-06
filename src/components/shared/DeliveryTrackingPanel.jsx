'use client';
import React from 'react';

export function DeliveryTrackingPanel({ rows, provider, onUpdate }) {
  return (
    <section className="mb-5 rounded-xl border bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold">Delivery tracking</h3>
        <span className="text-xs text-slate-500">Database records</span>
      </div>
      {!rows.length ? (
        <p className="text-sm text-slate-500">No delivery records found yet.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((r, i) => (
            <div
              key={`${r.subscriptionId}-${r.attendanceDate}-${i}`}
              className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0"
            >
              <div>
                <p className="text-sm font-medium">
                  {r.serviceName || 'Service'}
                  {r.residentName ? ` · ${r.residentName}` : ''}
                </p>
                <p className="text-xs text-slate-500">
                  {String(r.attendanceDate).slice(0, 10)} · {r.visitStatus || r.status}
                </p>
                {r.notes && <p className="text-xs text-slate-500">{r.notes}</p>}
              </div>
              {provider && onUpdate && (
                <div className="flex gap-1">
                  {['ARRIVED', 'COMPLETED'].map((status) => (
                    <button key={status} className="rounded-md border px-2 py-1 text-xs" onClick={() => onUpdate(r.subscriptionId, status)}>
                      {status === 'ARRIVED' ? 'Arrived' : 'Complete'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
