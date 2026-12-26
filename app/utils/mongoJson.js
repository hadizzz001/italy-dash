/** Raw database answers use MongoDB's JSON forms ({ $oid }, { $date }, { $numberLong }…): turn them into plain values. */
export function plain(v) {
  if (Array.isArray(v)) return v.map(plain);
  if (v instanceof Date) return v.toISOString();
  if (!v || typeof v !== 'object') return v;
  if ('$oid' in v) return String(v.$oid);
  if ('$date' in v) {
    const d = v.$date;
    const ms = d && typeof d === 'object' ? Number(d.$numberLong) : typeof d === 'number' ? d : Date.parse(d);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  for (const k of ['$numberInt', '$numberLong', '$numberDouble', '$numberDecimal']) if (k in v) return Number(v[k]);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
}
