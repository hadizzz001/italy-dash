import { NextResponse } from "next/server";
import JSZip from "jszip";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [products, categories, offers, orders, reviews] = await Promise.all([
      prisma.product.findMany(),
      prisma.category.findMany(),
      prisma.offer.findMany(),
      prisma.order.findMany(),
      prisma.review.findMany(),
    ]);

    const tables = {
      products,
      categories,
      offers,
      orders,
      reviews,
    };

    const zip = new JSZip();
    for (const [name, data] of Object.entries(tables)) {
      zip.file(`${name}.json`, JSON.stringify(data, null, 2));
    }

    const content = await zip.generateAsync({ type: "nodebuffer" });
    const date = new Date().toISOString().split("T")[0];

    return new NextResponse(content, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="backup-${date}.zip"`,
      },
    });
  } catch (err) {
    console.error("Backup error:", err);
    return NextResponse.json({ error: "Backup failed", details: String(err) }, { status: 500 });
  }
}
