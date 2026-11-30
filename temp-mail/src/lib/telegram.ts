import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export interface TelegramWebAppUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
}

export type TelegramAuthResult =
  | {
      valid: true;
      user: TelegramWebAppUser;
      authDate: number;
      queryId: string | null;
      startParam: string | null;
    }
  | {
      valid: false;
      reason: string;
    };

export function constantTimeMatch(provided: string | null | undefined, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Verifies Telegram Mini App `window.Telegram.WebApp.initData` using HMAC-SHA256
 * per https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function verifyTelegramInitData(
  initData: string | null | undefined,
  botToken: string | null | undefined,
  maxAgeSeconds = 86_400,
  nowSeconds = Math.floor(Date.now() / 1000),
): TelegramAuthResult {
  if (!initData || typeof initData !== "string" || initData.length > 8_192) {
    return { valid: false, reason: "Missing or oversized initData" };
  }
  if (!botToken || typeof botToken !== "string") {
    return { valid: false, reason: "Bot token not configured" };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) {
    return { valid: false, reason: "Invalid hash format" };
  }
  params.delete("hash");

  const entries = [...params.entries()].sort(([a], [b]) => a.localeCompare(b));
  if (!entries.length) {
    return { valid: false, reason: "Empty initData payload" };
  }
  const dataCheckString = entries.map(([key, value]) => `${key}=${value}`).join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const calculated = createHmac("sha256", secretKey).update(dataCheckString).digest();
  const provided = Buffer.from(hash, "hex");
  if (provided.length !== calculated.length || !timingSafeEqual(provided, calculated)) {
    return { valid: false, reason: "Signature mismatch" };
  }

  const authDateRaw = params.get("auth_date");
  const authDate = Number(authDateRaw);
  if (!authDateRaw || !Number.isInteger(authDate) || authDate <= 0) {
    return { valid: false, reason: "Invalid auth_date" };
  }
  if (authDate > nowSeconds + 60) {
    return { valid: false, reason: "Future auth_date" };
  }
  if (maxAgeSeconds > 0 && nowSeconds - authDate > maxAgeSeconds) {
    return { valid: false, reason: "Expired initData" };
  }

  const userRaw = params.get("user");
  if (!userRaw) {
    return { valid: false, reason: "Missing user field" };
  }

  try {
    const parsed = JSON.parse(userRaw) as Partial<TelegramWebAppUser>;
    if (!parsed || typeof parsed !== "object" || typeof parsed.id !== "number" || !Number.isSafeInteger(parsed.id) || parsed.id <= 0 || typeof parsed.first_name !== "string") {
      return { valid: false, reason: "Malformed user object" };
    }
    const user: TelegramWebAppUser = {
      id: parsed.id,
      first_name: parsed.first_name.slice(0, 128),
      ...(typeof parsed.last_name === "string" ? { last_name: parsed.last_name.slice(0, 128) } : {}),
      ...(typeof parsed.username === "string" ? { username: parsed.username.slice(0, 64) } : {}),
      ...(typeof parsed.language_code === "string" ? { language_code: parsed.language_code.slice(0, 16) } : {}),
      ...(typeof parsed.is_premium === "boolean" ? { is_premium: parsed.is_premium } : {}),
    };
    return {
      valid: true,
      user,
      authDate,
      queryId: params.get("query_id"),
      startParam: params.get("start_param"),
    };
  } catch {
    return { valid: false, reason: "Invalid user JSON" };
  }
}

export function sanitizeBotUsername(value: string | undefined): string {
  if (!value) return "";
  const cleaned = value.trim().replace(/^@+/, "");
  return /^[a-zA-Z0-9_]{3,32}$/.test(cleaned) ? cleaned : "";
}

export function createMonetagYmid(userId: number | string | null | undefined, placement: string): string {
  const safePlacement = placement.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) || "boost";
  const prefix = userId && /^\d{1,20}$/.test(String(userId)) ? `tg${userId}` : "anon";
  const nonce = randomBytes(6).toString("hex");
  return `${prefix}_${safePlacement}_${nonce}`.slice(0, 64);
}
