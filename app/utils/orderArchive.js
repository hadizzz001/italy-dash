// Cancelling, deleting and removing products from WEBSITE orders, without
// erasing anything (the rules are in app/utils/orderLines.js). SCENTO ONE does
// the same in the same database, so the two can never give the same pieces back
// twice: an order is archived only if it is not archived yet and still as it was
// read (same total, same number of lines), and only then do its pieces go back
// to the one stock shared with the shop and SCENTO ONE (app/utils/stockDb.js).
// Server-only. `raw` runs a database command; `single` and `variant` change stock.
import { plain } from './mongoJson';
import { idText, isArchived, lineMark, sameMark } from './orderLines';

/** Who did it, as the archive shows it (SCENTO ONE writes the employee). */
export const BY = 'Website dashboard';
/** The Archive page shows up to this many orders, the newest first. */
export const ARCHIVE_LIMIT = 1000;
const PAGE = 200;

const fail = (status, error) => ({ ok: false, status, error });
const isId = (v) => /^[a-f0-9]{24}$/i.test(String(v || ''));
const count = (v) => Number(v && typeof v === 'object' ? Object.values(v)[0] : v) || 0;
const roundCents = (n) => {
  const x = Number(n);
  return Number.isFinite(x) ? Math.round(Number((x * 100).toPrecision(15))) / 100 : 0;
};
const qtyOf = (l) => parseInt(l && l.quantity, 10) || 0;

/** Price of one piece of a line: its size's price, otherwise the selling price. */
function unitOf(l) {
  const colour = l.selectedSize && Array.isArray(l.color) ? l.color.find((c) => c && c.color === l.selectedColor) : null;
  const size = colour && Array.isArray(colour.sizes) ? colour.sizes.find((s) => s && s.size === l.selectedSize) : null;
  return roundCents(size ? size.price : l.discount);
}

export function orderArchiveWith({ raw, single, variant, now = () => new Date() }) {
  async function find(collection, filter, { projection, limit = 1, sort } = {}) {
    const res = await raw({ find: collection, filter, ...(projection ? { projection } : {}), ...(sort ? { sort } : {}), limit, batchSize: limit, singleBatch: true });
    return (res && res.cursor && res.cursor.firstBatch) || [];
  }
  const update = async (q, u) => count((await raw({ update: 'Order', updates: [{ q, u }] }))?.n);

  /** The order's total as SCENTO ONE counts it: lines, plus delivery, minus the discount code (on both). */
  async function newTotal(o, lines) {
    const subtotal = roundCents(lines.reduce((n, l) => n + roundCents(unitOf(l) * qtyOf(l)), 0));
    let per = 0;
    if (o.code) {
      const [offer] = await find('Offer', { code: String(o.code) });
      per = Number(plain(offer)?.per) || 0;
    }
    const before = roundCents(subtotal + roundCents(o.delivery));
    return roundCents(before - roundCents((before * per) / 100)).toFixed(2);
  }

  /** Gives one line's pieces back to the stock; false when that was not possible. */
  async function giveBack(l) {
    const id = idText(l && (l._id || l.id));
    const qty = qtyOf(l);
    if (!isId(id) || qty <= 0) return true;
    try {
      if (l.type === 'collection') return l.selectedColor ? !!(await variant(id, String(l.selectedColor), String(l.selectedSize || ''), qty)).ok : false;
      return !!(await single(id, qty)).ok;
    } catch (e) {
      console.error('Give back failed', id, e && e.message);
      return false;
    }
  }
  const named = (l) => `${(l && (l.sku || l.title)) || 'a product'} × ${qtyOf(l)}`;
  const backNote = (problems) => (problems.length ? `These pieces could not be put back in stock: ${problems.join(', ')}. Add them in All Products.` : '');

  /**
   * Cancels or deletes an order: it leaves the Orders page and stays in the
   * archive, and every piece goes back to the stock, once. `seen`: the lines as
   * the page showed them (lineMark), to refuse if the order changed meanwhile.
   */
  async function archiveOrder(id, { reason, note, seen }) {
    if (!isId(id)) return fail(404, 'Order not found.');
    if (reason !== 'cancelled' && reason !== 'deleted') return fail(400, 'Choose cancel or delete.');
    const verb = reason === 'cancelled' ? 'cancelling' : 'deleting';
    const [d] = await find('Order', { _id: { $oid: id } });
    if (!d) return fail(404, 'This order is no longer on the website.');
    const o = plain(d);
    if (isArchived(o)) return { ok: true, already: true, oid: o.oid, reason: o.archived.reason };
    const lines = Array.isArray(o.userInfo) ? o.userInfo : [];
    if (Array.isArray(seen) && (seen.length !== lines.length || lines.some((l, k) => !sameMark(lineMark(l), seen[k]))))
      return fail(409, `Order #${o.oid} was changed in the meantime (maybe in SCENTO ONE). Open it again before ${verb} it.`);
    const archived = { reason, at: now().toISOString(), by: BY, note: String(note || '').trim().slice(0, 1000) };
    const same = { _id: { $oid: id }, archived: null, total: d.total ?? null, ...(Array.isArray(d.userInfo) ? { userInfo: { $size: lines.length } } : {}) };
    if ((await update(same, { $set: { archived } })) !== 1) {
      const [again] = await find('Order', { _id: { $oid: id } }, { projection: { archived: 1 } });
      if (!again || isArchived(plain(again))) return { ok: true, already: true, oid: o.oid };
      return fail(409, `Order #${o.oid} was changed at the same moment. Open it again before ${verb} it.`);
    }
    const problems = [];
    for (const l of lines) if (!(await giveBack(l))) problems.push(named(l));
    const stockNote = backNote(problems);
    if (stockNote) await update({ _id: { $oid: id } }, { $set: { 'archived.stockNote': stockNote } });
    return { ok: true, oid: o.oid, reason, stockNote };
  }

  /** Removes one line (as seen at `index`), keeps it in the order's `removed` list for the archive, and gives its pieces back. */
  async function removeLine(id, index, seen) {
    if (!isId(id)) return fail(404, 'Order not found.');
    const [d] = await find('Order', { _id: { $oid: id } });
    if (!d) return fail(404, 'This order is no longer on the website.');
    const o = plain(d);
    if (isArchived(o)) return fail(409, `Order #${o.oid} is in the archive: it can no longer be changed.`);
    const lines = Array.isArray(o.userInfo) ? o.userInfo : [];
    const i = Number(index);
    if (!Number.isInteger(i) || i < 0 || i >= lines.length || !sameMark(lineMark(lines[i]), seen))
      return fail(409, `Order #${o.oid} was changed in the meantime (maybe in SCENTO ONE). Open it again.`);
    if (lines.length <= 1) return fail(400, 'An order keeps at least one product. Cancel or delete the whole order instead.');
    const { description: _long, ...line } = d.userInfo[i] || {};
    const total = await newTotal(o, lines.filter((_, k) => k !== i));
    const n = await update(
      { _id: { $oid: id }, archived: null, total: d.total ?? null, userInfo: { $size: lines.length } },
      { $set: { userInfo: d.userInfo.filter((_, k) => k !== i), total }, $push: { removed: { line, at: now().toISOString(), by: BY } } },
    );
    if (n !== 1) return fail(409, `Order #${o.oid} was changed at the same moment. Open it again.`);
    const back = await giveBack(lines[i]);
    return { ok: true, oid: o.oid, total, stockNote: back ? '' : backNote([named(lines[i])]) };
  }

  /** The Archive page: cancelled and deleted orders, and orders with products removed, the newest orders first. */
  async function listArchive(limit = ARCHIVE_LIMIT) {
    const filter = { $or: [{ archived: { $type: 'object' } }, { 'removed.0': { $exists: true } }] };
    const projection = { 'userInfo.description': 0, 'removed.line.description': 0 };
    const out = [];
    let last = null;
    while (out.length < limit) {
      const take = Math.min(PAGE, limit - out.length);
      const rows = await find('Order', last ? { $and: [filter, { _id: { $lt: { $oid: last } } }] } : filter, { projection, limit: take, sort: { _id: -1 } });
      out.push(...rows);
      if (rows.length < take) break;
      last = idText(rows[rows.length - 1]._id);
    }
    return out.map((doc) => {
      const { _id, ...rest } = plain(doc);
      return { id: _id, ...rest };
    });
  }

  return { archiveOrder, removeLine, listArchive };
}
