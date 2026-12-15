import { NextResponse } from 'next/server';
import { getOrder, signedIn } from '../../../utils/scentoOne';

// One SCENTO ONE sales order for its page in the dashboard (read-only).
export const dynamic = 'force-dynamic';
const PRIVATE = { 'Cache-Control': 'private, no-store' };

export async function GET(request, { params }) {
  if (!signedIn()) return NextResponse.json({ error: 'Please log in to the dashboard again.' }, { status: 401, headers: PRIVATE });
  try {
    const order = await getOrder(params.id);
    if (!order) return NextResponse.json({ error: 'This SCENTO ONE order was not found.' }, { status: 404, headers: PRIVATE });
    return NextResponse.json(order, { headers: PRIVATE });
  } catch (err) {
    console.error('SCENTO ONE order:', err);
    return NextResponse.json({ error: 'Could not load this order. Please try again.' }, { status: 500, headers: PRIVATE });
  }
}
