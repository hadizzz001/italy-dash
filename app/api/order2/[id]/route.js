import { PrismaClient } from '@prisma/client';
import { refuseArchived } from '../../../utils/archivedGuard';

const prisma = new PrismaClient();

export async function PATCH(request, { params }) {
    const { id } = params;
    const { remark } = await request.json();
  
    try {
      // Cancelled or deleted: kept in the Archive as it was.
      const refused = refuseArchived(await prisma.order.findUnique({ where: { id } }));
      if (refused) return refused;

      const order = await prisma.order.update({
        where: { id },
        data: {
            remark: remark, // Update the num field
        },
      });
  
      return new Response(JSON.stringify(order), { status: 200 });
    } catch (error) {
      console.error("Error updating order:", error);
      return new Response(JSON.stringify({ error: 'Failed to update order' }), { status: 500 });
    }
  }