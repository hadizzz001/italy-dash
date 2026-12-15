// app/api/stock4/route.js
// Raise one colour of a collection: body "id,qty,color".
// One stock is shared with the website and the SCENTO ONE sales portal, so the
// change is made safely even while orders come in (see app/utils/stockDb.js).
import { changeVariantStock, readParts, reply } from '../../utils/stockDb';

const toQty = (v) => {
  const n = parseInt(v, 10);
  return n > 0 ? n : NaN;
};

export async function PATCH(request) {
  try {
    const [id, qty, color] = await readParts(request);
    return reply(await changeVariantStock(id, color, '', toQty(qty)));
  } catch (error) {
    console.error('Error in /api/stock4 PATCH:', error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}
