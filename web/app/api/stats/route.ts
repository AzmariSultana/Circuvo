import { NextResponse } from "next/server";
import { publicEnv } from "@/lib/env";

// Cached by Next for 5 minutes: one backend call per window, not one per visitor.
export const revalidate = 300;

export async function GET() {
  const apiUrl = publicEnv.NEXT_PUBLIC_API_URL;
  
  try {
    const res = await fetch(`${apiUrl}/landing/stats`, {
      next: { revalidate: 300 },
    });
    
    if (!res.ok) {
      return NextResponse.json({ error: "Backend error" }, { status: res.status });
    }
    
    const json = await res.json();
    return NextResponse.json(json);
  } catch {
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 503 });
  }
}
