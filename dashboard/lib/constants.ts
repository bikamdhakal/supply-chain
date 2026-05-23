/** Enums + display metadata, mirrored from SupplyChainMVP.sol.
 *  Tailwind class strings are written out in full so the v4 scanner sees them. */

export const CATEGORIES = [
  'AGRICULTURE', 'LIVESTOCK', 'TEXTILE', 'HANDICRAFT', 'MEDICINE',
] as const;

export const TRACKING_STATUSES = [
  'HARVESTED', 'PROCESSED', 'IN_TRANSIT', 'AT_WAREHOUSE',
  'CUSTOMS_CLEARED', 'AT_RETAILER', 'SOLD',
] as const;

export const CERT_TYPES = [
  'ORGANIC', 'FOOD_SAFETY', 'CUSTOMS_CLEARANCE', 'COLD_CHAIN', 'FAIR_TRADE',
] as const;

export const ACTOR_ROLES = [
  'FARMER', 'PROCESSOR', 'DISTRIBUTOR', 'RETAILER', 'CUSTOMS', 'AUDITOR',
] as const;

/** Only these roles may create products on-chain. */
export const PRODUCER_ROLES = ['FARMER', 'PROCESSOR'] as const;

/** Badge styling + label per tracking status. */
export const STATUS_META: Record<string, { label: string; badge: string; dot: string }> = {
  HARVESTED:       { label: 'Harvested',       badge: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20', dot: 'bg-emerald-500' },
  PROCESSED:       { label: 'Processed',       badge: 'bg-teal-100 text-teal-800 ring-teal-600/20',          dot: 'bg-teal-500' },
  IN_TRANSIT:      { label: 'In transit',      badge: 'bg-amber-100 text-amber-800 ring-amber-600/20',       dot: 'bg-amber-500' },
  AT_WAREHOUSE:    { label: 'At warehouse',    badge: 'bg-sky-100 text-sky-800 ring-sky-600/20',             dot: 'bg-sky-500' },
  CUSTOMS_CLEARED: { label: 'Customs cleared', badge: 'bg-indigo-100 text-indigo-800 ring-indigo-600/20',    dot: 'bg-indigo-500' },
  AT_RETAILER:     { label: 'At retailer',     badge: 'bg-violet-100 text-violet-800 ring-violet-600/20',    dot: 'bg-violet-500' },
  SOLD:            { label: 'Sold',            badge: 'bg-slate-200 text-slate-700 ring-slate-600/20',       dot: 'bg-slate-500' },
};

/** Badge styling per actor role. */
export const ROLE_META: Record<string, { label: string; badge: string }> = {
  FARMER:      { label: 'Farmer',      badge: 'bg-emerald-100 text-emerald-800' },
  PROCESSOR:   { label: 'Processor',   badge: 'bg-teal-100 text-teal-800' },
  DISTRIBUTOR: { label: 'Distributor', badge: 'bg-amber-100 text-amber-800' },
  RETAILER:    { label: 'Retailer',    badge: 'bg-violet-100 text-violet-800' },
  CUSTOMS:     { label: 'Customs',     badge: 'bg-indigo-100 text-indigo-800' },
  AUDITOR:     { label: 'Auditor',     badge: 'bg-rose-100 text-rose-800' },
};

export const CATEGORY_LABEL: Record<string, string> = {
  AGRICULTURE: 'Agriculture',
  LIVESTOCK:   'Livestock',
  TEXTILE:     'Textile',
  HANDICRAFT:  'Handicraft',
  MEDICINE:    'Medicine',
};

export const CERT_LABEL: Record<string, string> = {
  ORGANIC:           'Organic',
  FOOD_SAFETY:       'Food Safety',
  CUSTOMS_CLEARANCE: 'Customs Clearance',
  COLD_CHAIN:        'Cold Chain',
  FAIR_TRADE:        'Fair Trade',
};

/** Title-case a SCREAMING_SNAKE label as a fallback. */
export function humanize(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
