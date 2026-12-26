import { PrismaClient } from '@prisma/client';
import { refuseArchived } from '../../../utils/archivedGuard';

const prisma = new PrismaClient();

export async function GET(request, { params }) {
  const { id } = params;

  try {

    const categories1 = await prisma.order.findUnique({
      where: { id },
    });

    if (!categories1 || categories1.length === 0) {
      return new Response(JSON.stringify({ message: 'No ids found for the specified type.' }), {
        status: 404,
      });
    }

    return new Response(JSON.stringify(categories1), { status: 200 });
  } catch (error) {
    console.error('Error fetching ids:', error);
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), { status: 500 });
  }
}




export async function PATCH(request, { params }) {
  const { id } = params;
  const body = await request.json(); // Parse the JSON body
  // The archive notes are written only by the archive routes.
  const { archived: _archived, removed: _removed, ...data } = body || {};

  try {
    // Cancelled or deleted: kept in the Archive as it was.
    const refused = refuseArchived(await prisma.order.findUnique({ where: { id } }));
    if (refused) return refused;

    const updatedOrder = await prisma.order.update({
      where: { id },
      data, // Pass dynamic fields (e.g., { paid: true } or { fulfillment: true })
    });

    return new Response(JSON.stringify(updatedOrder), { status: 200 });
  } catch (error) {
    console.error("Error updating order:", error);
    return new Response(JSON.stringify({ error: "Internal Server Error" }), { status: 500 });
  }
}


// Orders are never erased any more: cancelling or deleting one moves it to the
// archive and gives its stock back (POST /api/order/[id]/archive).
