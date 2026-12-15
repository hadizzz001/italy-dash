// SCENTO ONE (the sales portal) saves its sales orders in the same database as
// this dashboard, in its own collection `portal_sales_orders`. The dashboard only
// READS them, so nothing is copied and no order can be counted twice. Approving,
// rejecting and cancelling stay in SCENTO ONE, which also gives the website stock
// back when an order is rejected or cancelled.
// Server-only: used by the /api/scento-one-orders routes.
import { verify } from 'jsonwebtoken';
import { cookies } from 'next/headers';
import prisma from '../libs/prismadb';
import { COOKIE_NAME } from '../constants';

const COLLECTION = 'portal_sales_orders';
/** The Orders page lists the newest SCENTO ONE orders, up to this many. */
export const LIST_LIMIT = 1000;

const LIST_FIELDS = {
  number: 1,
  status: 1,
  repCode: 1,
  repName: 1,
  requestDate: 1,
  'customer.name': 1,
  'customer.customerCode': 1,
  totalQty: 1,
  net: 1,
  netHigh: 1,
  flags: 1,
  createdAt: 1,
};

const DETAIL_FIELDS = {
  ...LIST_FIELDS,
  'customer.mobile': 1,
  'customer.contact': 1,
  'customer.territory': 1,
  'customer.address': 1,
  discountPct: 1,
  paymentRequest: 1,
  standCapacity: 1,
  standQuantity: 1,
  notes: 1,
  lines: 1,
  mixes: 1,
  gross: 1,
  grossHigh: 1,
  discount: 1,
  discountHigh: 1,
  statusHistory: 1,
  stockTaken: 1,
  stockReturnedAt: 1,
};

/** These orders hold customers' phone numbers and addresses: only someone signed in to the dashboard may read them. */
export function signedIn() {
  const token = cookies().get(COOKIE_NAME)?.value;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return false;
  try {
    verify(token, secret);
    return true;
  } catch {
    return false;
  }
}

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

function shape(doc) {
  const { _id, ...rest } = plain(doc);
  return { id: _id, ...rest };
}

/** Newest first, without the customer's phone and address (the list does not show them). */
export async function listOrders() {
  const res = await prisma.$runCommandRaw({
    find: COLLECTION,
    filter: {},
    projection: LIST_FIELDS,
    sort: { _id: -1 },
    limit: LIST_LIMIT,
    batchSize: LIST_LIMIT,
    singleBatch: true,
  });
  return (res?.cursor?.firstBatch ?? []).map(shape);
}

/** One order with everything its page shows; null when there is no such order. */
export async function getOrder(id) {
  if (!/^[a-f0-9]{24}$/i.test(String(id || ''))) return null;
  const res = await prisma.$runCommandRaw({
    find: COLLECTION,
    filter: { _id: { $oid: String(id) } },
    projection: DETAIL_FIELDS,
    limit: 1,
    singleBatch: true,
  });
  const doc = res?.cursor?.firstBatch?.[0];
  return doc ? shape(doc) : null;
}
