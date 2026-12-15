// app/api/stock3/route.js
// Raise a single product: body "id,qty" (an item removed from an order, or an order deleted).
// One stock is shared with the website and the SCENTO ONE sales portal, so the
// change is made safely even while orders come in (see app/utils/stockDb.js).
import { changeSingleStock, readParts, reply } from '../../utils/stockDb';

const toQty = (v) => {
  const n = parseInt(v, 10);
  return n > 0 ? n : NaN;
};

export async function PATCH(request) {
  try {
    const [id, qty] = await readParts(request);
    return reply(await changeSingleStock(id, toQty(qty)));
  } catch (error) {
    console.error('Error in /api/stock3 PATCH:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}
