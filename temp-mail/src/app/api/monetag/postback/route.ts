import { NextResponse } from "next/server.js";
import { getConfiguredZoneId, parseMonetagPostback, recordMonetagPostback } from "../../../../lib/monetag.ts";
import { constantTimeMatch } from "../../../../lib/telegram.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });

export async function GET(request: Request) {
  const expectedSecret = process.env.MONETAG_POSTBACK_SECRET?.trim() ?? "";
  if (process.env.VERCEL && !expectedSecret) {
    return json({ error: "Monetag postback secret is not configured" }, 503);
  }

  const url = new URL(request.url);
  const { event, secret, error } = parseMonetagPostback(url);
  const providedSecret = request.headers.get("x-monetag-secret") ?? secret;

  if (expectedSecret && !constantTimeMatch(providedSecret, expectedSecret)) {
    return json({ error: "Unauthorized" }, 401);
  }

  if (!event) {
    return json({ error: error ?? "Invalid postback parameters" }, 400);
  }

  const configuredZone = getConfiguredZoneId();
  if (configuredZone && event.zoneId && event.zoneId !== configuredZone) {
    return json({ error: "Zone mismatch" }, 403);
  }

  try {
    const result = await recordMonetagPostback(event);
    return json({
      status: "ok",
      credited: result.credited,
      duplicate: result.duplicate,
      rewardEventType: event.rewardEventType,
    });
  } catch {
    console.error("Temp Mail Monetag postback storage failed");
    return json({ error: "Postback storage temporarily unavailable" }, 503);
  }
}
