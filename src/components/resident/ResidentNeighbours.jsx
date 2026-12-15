
'use client';

import React, { useEffect, useState } from 'react';

import { useAppState } from '@/context/AppState';
import { getNearbyNeighbours } from '@/services/communityService';

export const ResidentNeighbours = () => {
  const { sessionUser } = useAppState();

  const [neighbours, setNeighbours] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load nearby residents from backend API
  useEffect(() => {
    const loadNeighbours = async () => {
      const residentId = sessionUser?.userId;

      if (!residentId) {
        setError('Resident ID not found. Please login again.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');

        const result = await getNearbyNeighbours(residentId, 500);

        // Handle different API response formats
        const neighbourList = Array.isArray(result)
          ? result
          : Array.isArray(result?.neighbours)
            ? result.neighbours
            : Array.isArray(result?.data?.neighbours)
              ? result.data.neighbours
              : Array.isArray(result?.data)
                ? result.data
                : [];

        setNeighbours(neighbourList);
      } catch (err) {
        console.error('Neighbours API Error:', err);

        setError(
          err?.response?.data?.message ||
          err?.message ||
          'Neighbours load nahi ho sakay.'
        );
      } finally {
        setLoading(false);
      }
    };

    loadNeighbours();
  }, [sessionUser?.userId]);

  // Checkbox selection
  const toggleNeighbour = (userId) => {
    setSelected((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-2xl">

        {/* Page Heading */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            Add Neighbours
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Nearby residents within 500 meters of your location.
          </p>
        </div>

        {/* Loading */}
        {loading && (
          <div className="rounded-xl border bg-white p-6 text-center">
            <p className="text-sm text-gray-600">
              Loading nearby neighbours...
            </p>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-600">
              {error}
            </p>
          </div>
        )}

        {/* Neighbours List */}
        {!loading && !error && (
          <div className="space-y-3">

            {neighbours.length > 0 ? (
              neighbours.map((person) => (
                <label
                  key={person.userId}
                  className="flex cursor-pointer items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-indigo-300"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(person.userId)}
                    onChange={() =>
                      toggleNeighbour(person.userId)
                    }
                    className="h-5 w-5 accent-indigo-600"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-gray-900">
                      {person.name}
                    </p>

                    <p className="mt-1 text-sm text-gray-500">
                      {person.area || 'Area not available'}
                      {person.city ? `, ${person.city}` : ''}
                    </p>

                    {person.email && (
                      <p className="mt-1 text-xs text-gray-400">
                        {person.email}
                      </p>
                    )}
                  </div>
                </label>
              ))
            ) : (
              <div className="rounded-xl border-2 border-dashed border-gray-300 bg-white p-8 text-center">
                <h2 className="font-semibold text-gray-700">
                  No nearby residents found
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                  No residents were returned by the nearby neighbours API.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Selected Count */}
        {!loading && !error && neighbours.length > 0 && (
          <div className="mt-6 rounded-xl bg-indigo-50 p-4">
            <p className="font-semibold text-indigo-700">
              Selected residents: {selected.length}
            </p>
          </div>
        )}

      </div>
    </main>
  );
};
