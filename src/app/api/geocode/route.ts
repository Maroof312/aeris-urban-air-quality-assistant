import { NextResponse } from "next/server";
import { z } from "zod";
import { geocode } from "@/lib/api/geocode";
export async function GET(req: Request) {
  try {
    const q = z
      .string()
      .trim()
      .min(2)
      .max(100)
      .parse(new URL(req.url).searchParams.get("q") ?? "");
    return NextResponse.json(
      { results: await geocode(q) },
      { headers: { "Cache-Control": "public, max-age=86400" } },
    );
  } catch (e) {
    return NextResponse.json(
      { error: "Unable to geocode location" },
      { status: 400 },
    );
  }
}
