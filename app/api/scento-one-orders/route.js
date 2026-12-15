import { NextResponse } from 'next/server';
import { LIST_LIMIT, listOrders, signedIn } from '../../utils/scentoOne';

// SCENTO ONE's sales orders for the Orders page, read from the shared database
// (read-only). Always fresh, never cached: they change all the time.
export const dynamic = 'force-dynamic';
const PRIVATE = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  if (!signedIn()) return NextResponse.json({ error: 'Please log in to the dashboard again.' }, { status: 401, headers: PRIVATE });
  try {
    return NextResponse.json({ orders: await listOrders(), limit: LIST_LIMIT }, { headers: PRIVATE });
  } catch (err) {
    console.error('SCENTO ONE orders:', err);
    return NextResponse.json({ error: 'Could not load the SCENTO ONE orders. Please try again.' }, { status: 500, headers: PRIVATE });
  }
}
