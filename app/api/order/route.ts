

import prisma from "../../../prisma";
import { NextResponse } from "next/server";

// Read on every visit: without this, Next.js saves this list once at build time, and
// new orders (or orders just cancelled) would not show until the next deploy.
export const dynamic = "force-dynamic";

export async function main() {
    try {
        await prisma.$connect();

    }
    catch (err) {
        return Error("Database connect unsuccessful")
    }
}

export const GET = async (req: Request, res: NextResponse) => { 
    try { 
        console.time('start') 
        await main();  
        // Cancelled and deleted orders stay in the database, in the archive (/archive): not in this list.
        const posts = (await prisma.order.findMany({
            orderBy: {
                id: 'desc'
              }
        })).filter((order) => !order.archived); 
        console.timeEnd('start') 

        
        
        
        

        return new Response(JSON.stringify(posts), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });

    }
    catch (err) {
        return NextResponse.json({ message: "Error", err }, { status: 500 });
    }
    finally {
        await prisma.$disconnect();
    }
}; 



 

