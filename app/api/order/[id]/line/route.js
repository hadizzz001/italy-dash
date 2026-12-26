import { NextResponse } from 'next/server';
import { signedIn } from '../../../../utils/scentoOne';
import { orderArchive } from '../../../../utils/orderArchiveDb';

// Remove one product from a website order: body { index, seen }. Its pieces go
// back to the stock and the line is kept in the archive (the order's `removed` list).
export const dynamic = 'force-dynamic';
const PRIVATE = { 'Cache-Control': 'private, no-store' };

export async function POST(request, { params }) {
  if (!signedIn()) return NextResponse.json({ error: 'Please log in to the dashboard again.' }, { status: 401, headers: PRIVATE });
  try {
    const body = await request.json().catch(() => ({}));
    const r = await orderArchive.removeLine(String(params.id || ''), body.index, body.seen);
    return NextResponse.json(r.ok ? r : { error: r.error }, { status: r.ok ? 200 : r.status, headers: PRIVATE });
  } catch (err) {
    console.error('Remove order line:', err);
    return NextResponse.json({ error: 'Could not remove it. Please try again.' }, { status: 500, headers: PRIVATE });
  }
}
