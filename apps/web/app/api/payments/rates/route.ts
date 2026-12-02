import { NextResponse } from "next/server";
import { getUsdExchangeRates } from "@/lib/exchange-rates";

export async function GET() {
  const data = await getUsdExchangeRates();
  return NextResponse.json(
    {
      base: "USD",
      ...data,
    },
    {
      headers: {
        "Cache-Control": "private, max-age=300",
      },
    }
  );
}

