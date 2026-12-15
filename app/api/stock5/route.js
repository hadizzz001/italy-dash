// app/api/stock5/route.js
// Raise one colour and size of a collection: body "id,qty,color,size".
// One stock is shared with the website and the SCENTO ONE sales portal, so the
// change is made safely even while orders come in (see app/utils/stockDb.js).
import { changeVariantStock, readParts, reply } from '../../utils/stockDb';

const toQty = (v) => {
  const n = parseInt(v, 10);
  return n > 0 ? n : NaN;
};

export async function PATCH(request) {
  try {
    const [id, qty, color, size] = await readParts(request);
    return reply(await changeVariantStock(id, color, size, toQty(qty)));
  } catch (error) {
    console.error('Error in /api/stock5 PATCH:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}
