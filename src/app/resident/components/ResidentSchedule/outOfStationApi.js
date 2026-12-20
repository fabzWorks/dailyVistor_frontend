import { useEffect } from 'react';
import { subscriptionToUi } from '../../../../lib/communityMappers';
import { deliveryDateKey } from '../../../../lib/deliveryTime';

function getActivePeriods(periods) {
  return periods.filter((period) => ['ACTIVE', 'PENDING'].includes(String(period.status).toUpperCase()));
}

export function useResidentOutOfStation(community, setResidentOos) {
  const { outOfStation: periods, outOfStationDecisions: decisions, subscriptions, alternates, saveOutOfStation, cancelOut } = community;

  useEffect(() => {
    const activePeriods = getActivePeriods(periods);
    if (!activePeriods.length) {
      setResidentOos({ active: false, selectedDates: [], serviceDecisions: [] });
      return;
    }
    const activeIds = new Set(activePeriods.map((period) => period.oosId));
    const dates = new Set();
    for (const period of activePeriods) {
      const cursor = new Date(`${String(period.startDate).slice(0, 10)}T00:00:00`);
      const end = new Date(`${String(period.endDate).slice(0, 10)}T00:00:00`);
      for (let day = 0; cursor <= end && day < 90; day++) {
        dates.add(deliveryDateKey(cursor));
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    const restoredDecisions = decisions
      .filter((row) => activeIds.has(row.oosId))
      .map((row) => {
        const sub = subscriptions.find((x) => x.subscriptionId === Number(row.subscriptionId));
        const alt = alternates.find((x) => x.alternateId === Number(row.alternateId));
        if (!sub) return null;
        const ui = subscriptionToUi(sub);
        return {
          subscriptionId: String(sub.subscriptionId),
          date: String(row.serviceDate).slice(0, 10),
          coverageStatus: row.coverageStatus,
          serviceType: ui.serviceType,
          visitorName: ui.visitorName,
          action: String(row.action).toUpperCase() === 'SKIP' ? 'skip' : 'alternate',
          neighbourId: alt ? String(alt.alternateId) : null,
          neighbourName: alt?.name ?? null,
          neighbourPhone: alt?.phone ?? null,
          neighbourAddress: alt?.address ?? null,
          neighbourCoordinates: null,
        };
      })
      .filter(Boolean);
    setResidentOos({ active: true, selectedDates: [...dates].sort(), serviceDecisions: restoredDecisions });
  }, [periods, decisions, subscriptions, alternates, setResidentOos]);
  const saveResidentOos = async (dates, decisions = []) => {
    if (!dates.length) throw new Error('Kam az kam aik date select karein.');
    const sorted = [...dates].sort();
    const serviceDecisions = decisions.map((d) => ({
      subscriptionId: Number(d.subscriptionId),
      serviceDate: d.date,
      action: d.action === 'skip' ? 'SKIP' : 'ALTERNATE',
      alternateId: d.neighbourId ? Number(d.neighbourId) : null,
    }));
    await saveOutOfStation({
      startDate: sorted[0],
      endDate: sorted[sorted.length - 1],
      action: 'PAUSE',
      decisions: serviceDecisions,
    });
  };
  const cancelResidentOos = async () => {
    const active = getActivePeriods(periods);
    if (active.length) await Promise.all(active.map((x) => cancelOut(x.oosId)));
    else throw new Error('Koi active Out of Station record nahi mila.');
  };

  return { saveResidentOos, cancelResidentOos };
}
