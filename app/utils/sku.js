import { holdOn } from './onHold';
import { SCENTO_ONE_CODES } from './scentoOneCodes';
// SDI codes look like SDIL001, SDIG016, SDIU059.
const SDI_RE = /\bSDI[A-Z]{1,2}\d{3}\b/i;

// The SDI code of a product or order item: its SCENTO ONE code if listed,
// otherwise the `sku` field, otherwise the first SDI code in its description.
export function extractSku(item) {
  if (!item) return '';
  const official = SCENTO_ONE_CODES[String(item._id || item.id || '')];
  if (official) return official;
  if (item.sku && String(item.sku).trim()) return String(item.sku).trim().toUpperCase();
  const text = String(item.description || '').replace(/<[^>]+>/g, ' ');
  const m = text.match(SDI_RE);
  return m ? m[0].toUpperCase() : '';
}

/** Why the shop does not sell a product now ('Coming Soon', 'Out of Stock'), otherwise '' (see onHold.js). */
export const onHold = (product) =>
  holdOn(extractSku(product), String(product.description || '').replace(/<[^>]+>/g, ' '), product.title);
