import { NextResponse } from "next/server";
import { publicEnv } from "@/lib/env";

export const dynamic = "force-dynamic"; // or revalidate = 60

export async function GET() {
  const apiUrl = publicEnv.NEXT_PUBLIC_API_URL;
  
  try {
    const res = await fetch(`${apiUrl}/landing/stats`, {
      next: { revalidate: 60 },
    });
    
    if (!res.ok) {
      return NextResponse.json({ error: "Backend error" }, { status: res.status });
    }
    
    const json = await res.json();
    return NextResponse.json(json);
  } catch (err) {
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 503 });
  }
}
