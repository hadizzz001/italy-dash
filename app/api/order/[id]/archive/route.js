import { NextResponse } from 'next/server';
import { signedIn } from '../../../../utils/scentoOne';
import { orderArchive } from '../../../../utils/orderArchiveDb';

// Cancel or delete a website order: body { reason: 'cancelled' | 'deleted', note, seen }.
// Nothing is erased: the order moves to the archive and its pieces go back to the stock, once.
export const dynamic = 'force-dynamic';
const PRIVATE = { 'Cache-Control': 'private, no-store' };

export async function POST(request, { params }) {
  if (!signedIn()) return NextResponse.json({ error: 'Please log in to the dashboard again.' }, { status: 401, headers: PRIVATE });
  try {
    const body = await request.json().catch(() => ({}));
    const r = await orderArchive.archiveOrder(String(params.id || ''), { reason: body.reason, note: body.note, seen: body.seen });
    return NextResponse.json(r.ok ? r : { error: r.error }, { status: r.ok ? 200 : r.status, headers: PRIVATE });
  } catch (err) {
    console.error('Archive order:', err);
    return NextResponse.json({ error: 'Could not do it. Please try again.' }, { status: 500, headers: PRIVATE });
  }
}
