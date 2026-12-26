import { NextResponse } from 'next/server';
import { signedIn } from '../../utils/scentoOne';
import { orderArchive } from '../../utils/orderArchiveDb';
import { ARCHIVE_LIMIT } from '../../utils/orderArchive';

// The Archive page: cancelled and deleted website orders, and orders with products
// removed (the same archive SCENTO ONE shows). Always fresh, never cached.
export const dynamic = 'force-dynamic';
const PRIVATE = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  if (!signedIn()) return NextResponse.json({ error: 'Please log in to the dashboard again.' }, { status: 401, headers: PRIVATE });
  try {
    return NextResponse.json({ orders: await orderArchive.listArchive(), limit: ARCHIVE_LIMIT }, { headers: PRIVATE });
  } catch (err) {
    console.error('Archive:', err);
    return NextResponse.json({ error: 'Could not load the archive. Please try again.' }, { status: 500, headers: PRIVATE });
  }
}
