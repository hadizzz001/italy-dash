// Website orders: the small rules the pages and the server share (safe to use in pages).
//
// Cancelled and deleted orders are never erased. They stay in the Order
// collection with an `archived` note, { reason: 'cancelled' | 'deleted', at, by,
// note, stockNote? }, and a product removed from an order is kept in the order's
// `removed` list, { line, at, by }. SCENTO ONE (the sales portal) writes and reads
// the same fields, so both show the same archive.

export const ARCHIVE_WORDS = { cancelled: 'Cancelled', deleted: 'Deleted', line: 'Product removed' };

/** An id as text, also when it comes as { $oid }. */
export const idText = (v) => (v && typeof v === 'object' && '$oid' in v ? String(v.$oid) : String(v || ''));

/** What identifies a line of an order, to check it is still the same one when it is changed. */
export const lineMark = (l) => ({
  id: idText(l && (l._id || l.id)),
  color: String((l && l.selectedColor) || ''),
  size: String((l && l.selectedSize) || ''),
  quantity: parseInt(l && l.quantity, 10) || 0,
});

export const sameMark = (a, b) => !!a && !!b && a.id === String(b.id || '') && a.color === String(b.color || '') && a.size === String(b.size || '') && a.quantity === Number(b.quantity);

export const isArchived = (o) => !!o && !!o.archived && typeof o.archived === 'object';

export const customerName = (o) => [o?.cartItems?.fname, o?.cartItems?.lname].filter(Boolean).join(' ');

/** Everything in the archive, the latest first: cancelled and deleted orders, and the products removed from any order. */
export function archiveRows(orders) {
  const rows = [];
  for (const o of orders || []) {
    if (isArchived(o)) {
      const kind = o.archived.reason === 'deleted' ? 'deleted' : 'cancelled';
      rows.push({ key: `${o.id}:order`, kind, order: o, line: null, at: String(o.archived.at || ''), by: o.archived.by || '', note: o.archived.note || '' });
    }
    (Array.isArray(o.removed) ? o.removed : []).forEach((r, i) => {
      if (r && typeof r === 'object') rows.push({ key: `${o.id}:line${i}`, kind: 'line', order: o, line: r.line || {}, at: String(r.at || ''), by: r.by || '', note: '' });
    });
  }
  return rows.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}
