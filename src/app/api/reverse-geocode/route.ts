import { NextResponse } from "next/server";
import { z } from "zod";
import { NominatimSchema } from "@/lib/api/schemas";

const Input = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const { lat, lon } = Input.parse({
      lat: url.searchParams.get("lat"),
      lon: url.searchParams.get("lon"),
    });

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat,
      )}&lon=${encodeURIComponent(lon)}&zoom=10&addressdetails=1`,
      {
        headers: {
          Accept: "application/json",
          "User-Agent": "AERIS-Urban-Air-Quality-Assistant/1.0",
        },
        next: {
          revalidate: 3600,
        },
      },
    );

    if (!response.ok) {
      return NextResponse.json({ name: "Current location" }, { status: 200 });
    }

    const data = NominatimSchema.parse(await response.json());

    const address = data.address ?? {};

    const name =
      address.city ||
      address.town ||
      address.municipality ||
      address.village ||
      address.county ||
      "Current location";

    return NextResponse.json({
      name,
      city: address.city ?? null,
      town: address.town ?? null,
      village: address.village ?? null,
      country: address.country ?? null,
    });
  } catch {
    return NextResponse.json({ name: "Current location" }, { status: 200 });
  }
}
