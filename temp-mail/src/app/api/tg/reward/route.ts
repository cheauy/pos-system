import { NextResponse } from "next/server.js";
import { getMonetagEvent, getTelegramProfile, isValidYmid } from "../../../../lib/monetag.ts";
import { pollingRetryAfter } from "../../../../lib/rate-limit.ts";
import { verifyTelegramInitData } from "../../../../lib/telegram.ts";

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
  const retryAfter = pollingRetryAfter(request);
  if (retryAfter) {
    const response = json({ error: "Too many requests" }, 429);
    response.headers.set("Retry-After", String(retryAfter));
    return response;
  }

  const ymid = new URL(request.url).searchParams.get("ymid")?.trim() ?? "";
  if (!isValidYmid(ymid)) {
    return json({ error: "Invalid ymid" }, 400);
  }

  try {
    const event = await getMonetagEvent(ymid);
    if (!event) {
      return json({ status: "pending", credited: false });
    }

    let profile = null;
    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
    const initData = request.headers.get("x-telegram-init-data");
    if (event.telegramId && botToken && initData) {
      const auth = verifyTelegramInitData(initData, botToken);
      if (auth.valid && String(auth.user.id) === event.telegramId) {
        profile = await getTelegramProfile(event.telegramId);
      }
    }

    return json({
      status: event.rewardEventType,
      credited: event.rewardEventType === "valued",
      requestVar: event.requestVar,
      profile,
    });
  } catch {
    return json({ error: "Reward verification temporarily unavailable" }, 503);
  }
}
