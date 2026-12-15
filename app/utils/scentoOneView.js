// How SCENTO ONE sales orders are shown in this dashboard (safe to use in pages).

/** SCENTO ONE's address: the live one, or the copy started on this computer with `npm run dev -- -p 3002`. */
export const SCENTO_ONE_URL = process.env.NODE_ENV === 'development' ? 'http://localhost:3002' : 'https://sales.scentodiitalia.com';
export const scentoOneOrderUrl = (id) => `${SCENTO_ONE_URL}/requests/sale/${id}`;

/** The same words SCENTO ONE uses. */
export const SALE_STATUS = {
  PENDING: 'Pending office approval',
  APPROVED: 'Approved',
  DISPATCHED: 'Dispatched',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};

export const statusClass = (s) =>
  s === 'PENDING'
    ? 'bg-yellow-200 text-yellow-900'
    : s === 'APPROVED'
      ? 'bg-blue-100 text-blue-900'
      : s === 'DISPATCHED'
        ? 'bg-green-200 text-green-900'
        : 'bg-red-100 text-red-800';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = (n) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? '—' : usd.format(Number(n)));
/** "$100.00", or "$100.00 – $120.00" when a mixed assortment makes the price a range. */
export const moneyRange = (low, high) => money(low) + (Number(high) > Number(low) ? ' – ' + money(high) : '');

/** Date and time in Lebanon, as SCENTO ONE shows them. */
export const when = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Beirut', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';

export const perTeCode = (ref) => (ref ? `PT-${String(ref).padStart(3, '0')}` : '');

/** Same text as SCENTO ONE: the pieces per gender, or the office's choice. */
export function describeMix(m) {
  if (m.mode === 'office' || m.ladies === null || m.ladies === undefined) return 'office selects best sellers';
  return [
    ['Ladies', m.ladies, m.ladiesReq],
    ['Gents', m.gents, m.gentsReq],
    ['Unisex', m.unisex, m.unisexReq],
  ]
    .map(([name, pcs, pct]) => `${name} ${pcs ?? 0} pcs` + (m.mode === 'percent' && pct !== null && pct !== undefined ? ` (${pct}%)` : ''))
    .join(' / ');
}
