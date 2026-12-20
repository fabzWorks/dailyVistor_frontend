import { MILK_PRODUCTS } from '../ServiceProductPicker/ServiceProductPicker';

export const SERVICE_OPTIONS = [
  { id: 'milkman', label: 'Milkman', icon: '🥛' },
  { id: 'newspaper', label: 'Newspaper', icon: '📰' },
  { id: 'garbage', label: 'Garbage Collector', icon: '🗑️' },
];

export function serviceLabel(serviceId) {
  return SERVICE_OPTIONS.find((service) => service.id === serviceId)?.label || serviceId;
}

export function bookingError(service, groups) {
  if (!service) return 'Please select a service type';
  if (!groups.some((group) => group.days.length)) return 'Select at least one day in a group';

  for (let index = 0; index < groups.length; index += 1) {
    const group = groups[index];
    if (!group.days.length) continue;
    if (service === 'milkman' && !group.milkProducts.length) {
      return `Select at least one milk product in group ${index + 1}`;
    }
    if (service === 'newspaper' && !group.papers.length) {
      return `Select at least one newspaper in group ${index + 1}`;
    }
  }
  return null;
}

export function providerCards(result, groups, serviceType) {
  const rows = Array.isArray(result) ? result : result?.providers || [];
  const cards = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const id = String(row.provider_id ?? row.providerId ?? row.id ?? '');
    if (!id) continue;
    const prices = row.priceList ?? [];
    let weeklyCost = 0;
    for (const group of groups) {
      for (const item of group.items) {
        const product = prices.find((price) => price.productName === item.productName);
        weeklyCost += Number(product?.price ?? 0) * item.quantity * group.days.length;
      }
    }

    cards.push({
      id,
      name: String(row.user_name ?? row.userName ?? row.name ?? `Provider ${index + 1}`),
      profession: String(row.service_type ?? row.serviceType ?? serviceType),
      distance: row.distance != null ? `${Number(row.distance).toFixed(1)} km` : 'Nearby',
      available: true,
      area: String(row.area ?? row.address_line ?? ''),
      estimatedMonthly: weeklyCost * 52 / 12,
      priceList: prices.map((product) => ({
        productName: String(product.productName),
        unit: String(product.unit),
        price: Number(product.price),
      })),
    });
  }
  return cards;
}

export const NEWSPAPERS = [
  { id: 'dawn', label: 'Dawn', db: 'Dawn', lang: 'EN' },
  { id: 'thenews', label: 'The News', db: 'The News', lang: 'EN' },
  { id: 'jang', label: 'Jang', db: 'Jang', lang: 'UR' },
  { id: 'express', label: 'Express', db: 'Express', lang: 'UR' },
  { id: 'tribune', label: 'Tribune', db: 'Tribune', lang: 'EN' },
  { id: 'geo', label: 'Geo', db: 'Geo', lang: 'UR' },
];

export function buildItems(service, g) {
  if (service === 'milkman') {
    return MILK_PRODUCTS.filter((p) => g.milkProducts.includes(p.id)).map((p) => ({
      productName: p.db,
      quantity: g.productQtys[p.id] ?? p.def,
    }));
  }
  if (service === 'newspaper') {
    return NEWSPAPERS.filter((n) => g.papers.includes(n.id)).map((n) => ({ productName: n.db, quantity: 1 }));
  }
  if (service === 'garbage') return [{ productName: 'Garbage Collection', quantity: g.garbageKg }];
  return [];
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const FULL_DAYS = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export function requestGroups(service, groups) {
  return groups.filter((group) => group.days.length > 0).map((group) => ({
    days: group.days.map((day) => FULL_DAYS[day] ?? day),
    from: group.from,
    to: group.to === '00:00' ? '24:00' : group.to,
    items: buildItems(service, group),
  }));
}

export const newGroup = () => ({
  id: `g-${Date.now()}`,
  days: [],
  from: '06:00',
  to: '07:00',
  milkProducts: [],
  productQtys: {},
  papers: [],
  garbageKg: 1,
});
