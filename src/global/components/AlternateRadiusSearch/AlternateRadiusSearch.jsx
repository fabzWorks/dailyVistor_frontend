'use client';

import { useEffect, useId, useState } from 'react';
import { Search } from 'lucide-react';
import './AlternateRadiusSearch.css';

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

// Parent props come from SearchNeighbours (src/app/resident/profile/SearchNeighbours.jsx), VisitorProfile (src/app/visitor/components/VisitorProfile/VisitorProfile.jsx).
export function AlternateRadiusSearch({ search, theme }) {
  const id = useId();
  const buttonColor = theme === 'teal' ? 'alternate-radius-search-buttoncolor' : 'alternate-radius-search-buttoncolor-2';

  return (
    <form onSubmit={search.submit} className="alternate-radius-search-form">
      <label htmlFor={id} className="alternate-radius-search-search-radius-km-label">Search radius (km)</label>
      <div className="alternate-radius-search-row">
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
          className="alternate-radius-search-number-field"
        />
        <button type="submit" className={`alternate-radius-search-submit-button ${buttonColor}`}>
          {/* Child props go to Search (lucide-react). */}
          <Search className="alternate-radius-search-size-search" aria-hidden="true" /> Search
        </button>
      </div>
      {search.loading && <p role="status" className="alternate-radius-search-searching-nearby-accounts-text">Searching nearby accounts…</p>}
      {search.error && <p role="alert" className="alternate-radius-search-text">{search.error}</p>}
    </form>
  );
}
