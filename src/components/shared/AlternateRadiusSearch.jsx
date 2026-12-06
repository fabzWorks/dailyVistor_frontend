'use client';

import { useEffect, useId, useState } from 'react';
import { Search } from 'lucide-react';

export function useAlternateRadiusSearch(enabled, loadNearby, defaultRadiusKm) {
  const [draftRadius, setDraftRadius] = useState(null);
  const [search, setSearch] = useState(null);
  const [result, setResult] = useState(null);
  const radiusKm = search?.radiusKm ?? defaultRadiusKm;

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    loadNearby(radiusKm).then(
      (rows) => { if (current) setResult({ search, radiusKm, rows }); },
      (error) => {
        if (current) setResult({ search, radiusKm, error: error instanceof Error ? error.message : 'Search failed. Try again.' });
      },
    );
    return () => { current = false; };
  }, [enabled, loadNearby, radiusKm, search]);

  const matches = result?.search === search && result.radiusKm === radiusKm;
  const input = draftRadius ?? defaultRadiusKm ?? '';

  function submit(event) {
    event.preventDefault();
    setSearch({ radiusKm: Number(input) });
  }

  return {
    input,
    setInput: setDraftRadius,
    submit,
    radiusKm,
    loading: !matches,
    error: matches ? result.error : null,
    rows: matches ? result.rows ?? [] : [],
  };
}

export function AlternateRadiusSearch({ search, theme }) {
  const id = useId();
  const buttonColor = theme === 'teal' ? 'bg-teal-600 hover:bg-teal-700' : 'bg-blue-600 hover:bg-blue-700';

  return (
    <form onSubmit={search.submit} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
      <label htmlFor={id} className="block text-sm font-semibold text-slate-800">Search radius (km)</label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0.01"
          max="500"
          step="any"
          required
          value={search.input}
          onChange={(event) => search.setInput(event.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
        />
        <button type="submit" className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-white ${buttonColor}`}>
          <Search className="h-4 w-4" aria-hidden="true" /> Search
        </button>
      </div>
      {search.loading && <p role="status" className="text-xs text-slate-500">Searching nearby accounts…</p>}
      {search.error && <p role="alert" className="text-xs text-red-700">{search.error}</p>}
    </form>
  );
}
