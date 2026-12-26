// Server side: cancelled and deleted orders are kept in the Archive as they were.
// The older order routes (save details, receipt number, remark, add a product) ask
// this first, so a page left open, or an order cancelled meanwhile in SCENTO ONE,
// does not change an archived order.
import { isArchived } from './orderLines';

/** A 409 answer when the order is in the Archive; null when it can still be changed. */
export function refuseArchived(order) {
  if (!isArchived(order)) return null;
  const what = order.archived.reason === 'deleted' ? 'deleted' : 'cancelled';
  return Response.json(
    { error: `Order #${order.oid} was ${what} (it is in the Archive): it can no longer be changed.`, archived: true },
    { status: 409, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
