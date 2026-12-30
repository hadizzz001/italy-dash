// ONE STOCK for the website, this dashboard and the SCENTO ONE sales portal:
// the `stock` of each product (or the qty of each colour / size). Website and
// portal orders change it at any moment, so every change made here is either a
// "compare and set" (written only if the stock is still the number just read)
// or an atomic $inc. A change can never undo an order placed at the same moment.
// Server-only: used by the /api/stock* routes, the product update route and the
// order archive (orderArchiveDb.js: cancelling an order or removing a line gives stock back).
import prisma from '../libs/prismadb';
import { onHold } from './sku';

const TRIES = 8;
const fail = (status, error) => ({ ok: false, status, error });

// Single products keep their stock as text ("12"). Pieces are taken (delta below 0) for an order
// only: never of a product that must not be ordered now (onHold.js), whatever is left.
export async function changeSingleStock(id, delta) {
  if (!/^[a-f0-9]{24}$/i.test(String(id || '')) || !Number.isInteger(delta) || delta === 0) return fail(400, 'Invalid stock or quantity');
  for (let i = 0; i < TRIES; i++) {
    const product = await prisma.product.findUnique({ where: { id }, select: { id: true, title: true, sku: true, description: true, stock: true, type: true } });
    if (!product) return fail(404, 'Product not found');
    const hold = delta < 0 && onHold(product);
    if (hold) return fail(409, `${product.title} cannot be ordered now: ${hold}.`);
    if (product.type !== 'single') return fail(400, 'Invalid product type');
    const have = parseInt(product.stock, 10);
    if (Number.isNaN(have)) return fail(400, 'Invalid stock or quantity');
    if (have + delta < 0) return fail(400, 'Insufficient stock');
    const res = await prisma.product.updateMany({ where: { id, stock: product.stock }, data: { stock: String(have + delta) } });
    if (res.count === 1) return { ok: true, stock: String(have + delta) };
    // An order changed it in between: read it again.
  }
  return fail(409, 'The stock of this product is changing right now. Please try again.');
}

// Collection products keep a number per colour, or per colour and size (in the `color` list).
export async function changeVariantStock(id, color, size, delta) {
  if (!/^[a-f0-9]{24}$/i.test(String(id || '')) || !Number.isInteger(delta) || delta === 0 || !color) return fail(400, 'Missing or invalid id, color, or quantity');
  const need = delta < 0 ? { qty: { $gte: -delta } } : {};
  const update = size
    ? {
        q: { _id: { $oid: id }, color: { $elemMatch: { color, sizes: { $elemMatch: { size, ...need } } } } },
        u: { $inc: { 'color.$[c].sizes.$[s].qty': delta } },
        arrayFilters: [{ 'c.color': color }, { 's.size': size }],
      }
    : { q: { _id: { $oid: id }, color: { $elemMatch: { color, ...need } } }, u: { $inc: { 'color.$.qty': delta } } };
  const res = await prisma.$runCommandRaw({ update: 'Product', updates: [update] });
  if (Number(res && res.n) === 1) return { ok: true };
  return fail(400, size ? 'Size not found or insufficient stock' : 'Color not found or insufficient stock');
}

// Reads "a,b,c" bodies the dashboard pages send to the /api/stock* routes.
export async function readParts(request) {
  return (await request.text()).split(',').map((s) => s.trim());
}

export function reply(result) {
  return new Response(JSON.stringify(result.ok ? { success: true, ...result } : { error: result.error }), {
    status: result.ok ? 200 : result.status || 500,
    headers: { 'Content-Type': 'application/json' },
  });
}
