import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Update Product API
export async function PATCH(request, { params }) {
  const { id } = params;
  const {
    title,
    sku,
    description,
    price,
    discount,
    img,
    category,
    stock,
    stockWas,
    arrival ,
    color ,
    type ,


  } = await request.json();

  console.log("imgs are: ", img);


  try {
    const data = {
      title,
      ...(sku !== undefined && { sku: sku ? String(sku).trim().toUpperCase() : null }), // only when sent
      description,
      price,
      discount,
      img,
      category,
      stock,
      arrival ,
      color ,
      type ,
    };

    // The stock is shared with live website and SCENTO ONE portal orders, which
    // can change it while this form is open (stockWas = the number when it was
    // opened). Not edited: keep the number in the database. Edited: save it only
    // if no order changed it meanwhile; otherwise say what it is now (409).
    const guarded = stockWas !== undefined && stockWas !== null && stockWas !== '';
    if (guarded && String(stock) === String(stockWas)) data.stock = undefined;
    if (guarded && data.stock !== undefined) {
      const res = await prisma.product.updateMany({ where: { id, stock: String(stockWas) }, data });
      if (res.count !== 1) {
        const now = await prisma.product.findUnique({ where: { id }, select: { stock: true } });
        return new Response(JSON.stringify({ error: 'stock_changed', stock: now ? now.stock : null }), { status: 409 });
      }
      const saved = await prisma.product.findUnique({ where: { id } });
      return new Response(JSON.stringify(saved), { status: 200 });
    }

    // Update product and its specifications
    const updatedProduct = await prisma.product.update({
      where: { id },
      data,
    });

    return new Response(JSON.stringify(updatedProduct), { status: 200 });
  } catch (error) {
    console.error('Error updating product:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to update product' }),
      { status: 500 }
    );
  }
}

// Delete Product API
export async function DELETE(request, { params }) {
  const { id } = params;

  try {
 

    // Delete the product
    await prisma.product.delete({
      where: { id },
    });

    return new Response(
      JSON.stringify({ message: 'Product deleted successfully' }),
      { status: 200 }
    );
  } catch (error) {
    console.error('Error deleting product:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to delete product' }),
      { status: 500 }
    );
  }
}

