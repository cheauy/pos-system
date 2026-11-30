import { NextResponse } from "next/server.js";
import { getMonetagPublicConfig, getTelegramProfile } from "../../../../lib/monetag.ts";
import { pollingRetryAfter } from "../../../../lib/rate-limit.ts";
import { verifyTelegramInitData } from "../../../../lib/telegram.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_384;

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });

export async function POST(request: Request) {
  const retryAfter = pollingRetryAfter(request);
  if (retryAfter) {
    const response = json({ error: "Too many requests" }, 429);
    response.headers.set("Retry-After", String(retryAfter));
    return response;
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  const publicConfig = getMonetagPublicConfig();

  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return json({ error: "Could not read request body" }, 400);
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return json({ error: "Payload too large" }, 413);
  }

  let initData = "";
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { initData?: unknown };
      if (typeof parsed?.initData === "string") initData = parsed.initData;
    } catch {
      return json({ error: "Invalid JSON payload" }, 400);
    }
  }

  if (!botToken) {
    return json({
      authenticated: false,
      botAuthConfigured: false,
      postbackConfigured: publicConfig.postbackConfigured,
      profile: null,
    });
  }

  const verification = verifyTelegramInitData(initData, botToken);
  if (!verification.valid) {
    return json(
      {
        authenticated: false,
        botAuthConfigured: true,
        postbackConfigured: publicConfig.postbackConfigured,
        error: verification.reason,
      },
      401,
    );
  }

  try {
    const profile = await getTelegramProfile(String(verification.user.id));
    return json({
      authenticated: true,
      botAuthConfigured: true,
      postbackConfigured: publicConfig.postbackConfigured,
      user: {
        id: verification.user.id,
        firstName: verification.user.first_name,
        username: verification.user.username ?? null,
        languageCode: verification.user.language_code ?? null,
        isPremium: Boolean(verification.user.is_premium),
      },
      profile,
    });
  } catch {
    return json({ error: "Profile storage temporarily unavailable" }, 503);
  }
}
