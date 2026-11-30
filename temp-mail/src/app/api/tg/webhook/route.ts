import { NextResponse } from "next/server.js";
import { SITE_URL } from "../../../../lib/config.ts";
import { constantTimeMatch } from "../../../../lib/telegram.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_UPDATE_BYTES = 65_536;

interface TelegramUpdate {
  message?: {
    chat?: { id?: number; type?: string };
    text?: string;
    from?: { language_code?: string };
  };
}

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });

export async function POST(request: Request) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  if (!botToken) {
    return json({ error: "Telegram bot token is not configured" }, 503);
  }

  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? "";
  if (webhookSecret) {
    const headerToken = request.headers.get("x-telegram-bot-api-secret-token");
    if (!constantTimeMatch(headerToken, webhookSecret)) {
      return json({ error: "Unauthorized" }, 401);
    }
  } else if (process.env.VERCEL) {
    return json({ error: "Telegram webhook secret is not configured" }, 503);
  }

  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_UPDATE_BYTES) {
    return json({ ok: true });
  }

  let update: TelegramUpdate;
  try {
    update = JSON.parse(raw) as TelegramUpdate;
  } catch {
    return json({ error: "Malformed JSON" }, 400);
  }

  const chatId = update.message?.chat?.id;
  const text = update.message?.text?.trim() ?? "";
  if (typeof chatId !== "number" || !Number.isSafeInteger(chatId)) {
    return json({ ok: true });
  }

  const isStartOrHelp = /^\/(start|help)(?:@\w+)?(?:\s|$)/i.test(text);
  if (!isStartOrHelp) {
    return json({ ok: true });
  }

  const miniAppUrl = `${SITE_URL}/tg`;
  const replyText = [
    "📬 Temp Mailbox — Instant 10-Min OTP Inbox",
    "បង្កើតអ៊ីមែលបណ្ដោះអាសន្ន @tumnob.site និងទទួលកូដ OTP ភ្លាមៗក្នុង Telegram។",
    "",
    "• Receive-only public inbox (10-min expiry, max 20 messages)",
    "• Auto 4–8 digit OTP copy & multi-inbox vault",
    "• Do not use for banking, passwords, or private accounts.",
  ].join("\n");

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: replyText,
        reply_markup: {
          inline_keyboard: [
            [{ text: "📬 Open Temp Mailbox / បើកប្រអប់សារ", web_app: { url: miniAppUrl } }],
          ],
        },
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      console.error("Temp Mail Telegram webhook sendMessage failed");
    }
  } catch {
    console.error("Temp Mail Telegram webhook network error");
  }

  return json({ ok: true });
}
