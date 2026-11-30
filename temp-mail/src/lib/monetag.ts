import { SITE_URL } from "./config.ts";

function sanitizeBotUsername(value: string | undefined): string {
  if (!value) return "";
  const cleaned = value.trim().replace(/^@+/, "");
  return /^[a-zA-Z0-9_]{3,32}$/.test(cleaned) ? cleaned : "";
}

export const DEFAULT_MONETAG_ZONE_ID = "12388963";
export const DEFAULT_MONETAG_SDK_URL = "https://libtl.com/sdk.js";
export const MAX_VAULT_SLOTS = 5;
export const BASE_VAULT_SLOTS = 1;
const EVENT_TTL_SECONDS = 86_400; // 24 hours
const PROFILE_TTL_SECONDS = 30 * 86_400; // 30 days
const MAX_MEMORY_EVENTS = 5_000;
const MAX_MEMORY_PROFILES = 2_000;

export type RewardPlacementId =
  | "super_timer_boost"
  | "unlock_inbox_slot"
  | "instant_reroll"
  | "sponsor_popup_boost";

export interface RewardDefinition {
  id: RewardPlacementId;
  format: "interstitial" | "popup";
  xp: number;
  extendMinutes: number;
  unlockSlot: boolean;
  instantReroll: boolean;
}

export const REWARD_DEFINITIONS: Record<RewardPlacementId, RewardDefinition> = {
  super_timer_boost: {
    id: "super_timer_boost",
    format: "interstitial",
    xp: 100,
    extendMinutes: 30,
    unlockSlot: false,
    instantReroll: false,
  },
  unlock_inbox_slot: {
    id: "unlock_inbox_slot",
    format: "interstitial",
    xp: 120,
    extendMinutes: 0,
    unlockSlot: true,
    instantReroll: false,
  },
  instant_reroll: {
    id: "instant_reroll",
    format: "interstitial",
    xp: 75,
    extendMinutes: 10,
    unlockSlot: false,
    instantReroll: true,
  },
  sponsor_popup_boost: {
    id: "sponsor_popup_boost",
    format: "popup",
    xp: 60,
    extendMinutes: 15,
    unlockSlot: false,
    instantReroll: false,
  },
};

export interface MonetagPublicConfig {
  zoneId: string;
  sdkUrl: string;
  inAppEnabled: boolean;
  botUsername: string;
  postbackConfigured: boolean;
  botAuthConfigured: boolean;
  postbackTemplate: string;
}

export interface MonetagPostbackEvent {
  ymid: string;
  zoneId: string;
  subZoneId: string;
  eventType: string;
  rewardEventType: "valued" | "non_valued" | "unknown";
  requestVar: string;
  telegramId: string;
  estimatedPrice: number;
  receivedAt: number;
}

export interface TelegramUserProfile {
  telegramId: string;
  xp: number;
  unlockedSlots: number;
  valuedAds: number;
  updatedAt: number;
}

declare global {
  var __monetagEvents: Map<string, MonetagPostbackEvent> | undefined;
  var __tgProfiles: Map<string, TelegramUserProfile> | undefined;
}

function getEventMemory() {
  return (globalThis.__monetagEvents ??= new Map<string, MonetagPostbackEvent>());
}

function getProfileMemory() {
  return (globalThis.__tgProfiles ??= new Map<string, TelegramUserProfile>());
}

function redisSettings() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

async function redis<T>(command: (string | number)[]): Promise<T> {
  const settings = redisSettings();
  if (!settings) throw new Error("Shared storage is not configured");
  const response = await fetch(settings.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${settings.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error("Storage unavailable");
  const result = (await response.json()) as { result: T; error?: string };
  if (result.error) throw new Error("Storage command failed");
  return result.result;
}

export function sanitizeZoneId(value: string | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  return /^\d{4,12}$/.test(trimmed) ? trimmed : "";
}

export function sanitizeMonetagSdkUrl(value: string | undefined): string {
  if (!value) return DEFAULT_MONETAG_SDK_URL;
  const trimmed = value.trim();
  const normalized = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "https:" || !parsed.hostname.includes(".")) {
      return DEFAULT_MONETAG_SDK_URL;
    }
    return parsed.href;
  } catch {
    return DEFAULT_MONETAG_SDK_URL;
  }
}

export function getConfiguredZoneId(): string {
  return sanitizeZoneId(process.env.NEXT_PUBLIC_MONETAG_ZONE_ID) || DEFAULT_MONETAG_ZONE_ID;
}

export function getMonetagPublicConfig(): MonetagPublicConfig {
  const zoneId = getConfiguredZoneId();
  const sdkUrl = sanitizeMonetagSdkUrl(process.env.NEXT_PUBLIC_MONETAG_SDK_URL);
  const inAppFlag = (process.env.NEXT_PUBLIC_MONETAG_INAPP_ENABLED ?? "true").trim().toLowerCase();
  const inAppEnabled = Boolean(zoneId) && inAppFlag !== "false" && inAppFlag !== "0";
  const botUsername = sanitizeBotUsername(process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME);
  const postbackConfigured = Boolean(process.env.MONETAG_POSTBACK_SECRET?.trim());
  const botAuthConfigured = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
  const postbackTemplate = `${SITE_URL}/api/monetag/postback?secret=YOUR_MONETAG_POSTBACK_SECRET&ymid={ymid}&zone_id={zone_id}&sub_zone_id={sub_zone_id}&event_type={event_type}&reward_event_type={reward_event_type}&request_var={request_var}&telegram_id={telegram_id}&estimated_price={estimated_price}`;
  return {
    zoneId,
    sdkUrl,
    inAppEnabled,
    botUsername,
    postbackConfigured,
    botAuthConfigured,
    postbackTemplate,
  };
}

export function isValidYmid(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{4,96}$/.test(value);
}

export function parseRewardPlacement(requestVar: string | null | undefined, ymid?: string): RewardDefinition | null {
  const candidates = [requestVar ?? "", ymid ?? ""];
  for (const raw of candidates) {
    const normalized = raw.trim().toLowerCase();
    for (const id of Object.keys(REWARD_DEFINITIONS) as RewardPlacementId[]) {
      if (normalized === id || normalized.endsWith(`_${id}`) || normalized.includes(`_${id}_`)) {
        return REWARD_DEFINITIONS[id];
      }
    }
  }
  return null;
}

export function parseMonetagPostback(url: URL): {
  event: MonetagPostbackEvent | null;
  secret: string | null;
  error?: string;
} {
  const params = url.searchParams;
  const secret = params.get("secret");
  const ymid = params.get("ymid")?.trim() ?? "";
  if (!isValidYmid(ymid)) {
    return { event: null, secret, error: "Invalid or missing ymid" };
  }

  const zoneId = params.get("zone_id")?.trim() ?? "";
  if (zoneId && !/^\d{1,16}$/.test(zoneId)) {
    return { event: null, secret, error: "Invalid zone_id" };
  }

  const subZoneId = params.get("sub_zone_id")?.trim().slice(0, 32) ?? "";
  const eventType = (params.get("event_type")?.trim().toLowerCase() ?? "impression").slice(0, 32);
  const rawRewardType = (params.get("reward_event_type")?.trim().toLowerCase() ?? "").slice(0, 32);
  const rewardEventType: MonetagPostbackEvent["rewardEventType"] =
    rawRewardType === "valued"
      ? "valued"
      : rawRewardType === "non_valued"
        ? "non_valued"
        : "unknown";

  const requestVar = (params.get("request_var")?.trim() ?? "").slice(0, 80);
  const rawTelegramId = params.get("telegram_id")?.trim() ?? "";
  const telegramId = /^\d{1,20}$/.test(rawTelegramId) ? rawTelegramId : extractTelegramIdFromYmid(ymid);

  const rawPrice = params.get("estimated_price")?.trim() ?? "0";
  const parsedPrice = Number(rawPrice);
  const estimatedPrice = Number.isFinite(parsedPrice) && parsedPrice >= 0 && parsedPrice < 10_000 ? parsedPrice : 0;

  return {
    secret,
    event: {
      ymid,
      zoneId,
      subZoneId,
      eventType,
      rewardEventType,
      requestVar,
      telegramId,
      estimatedPrice,
      receivedAt: Date.now(),
    },
  };
}

export function extractTelegramIdFromYmid(ymid: string): string {
  const match = /^tg(\d{1,20})_/.exec(ymid);
  return match ? match[1] : "";
}

const eventKey = (ymid: string) => `temp-mailbox:monetag:ymid:${ymid}`;
const profileKey = (telegramId: string) => `temp-mailbox:tg:profile:${telegramId}`;

export async function getTelegramProfile(telegramId: string): Promise<TelegramUserProfile> {
  const fallback: TelegramUserProfile = {
    telegramId,
    xp: 0,
    unlockedSlots: BASE_VAULT_SLOTS,
    valuedAds: 0,
    updatedAt: Date.now(),
  };
  if (!/^\d{1,20}$/.test(telegramId)) return fallback;

  if (redisSettings()) {
    const raw = await redis<string | null>(["GET", profileKey(telegramId)]);
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw) as Partial<TelegramUserProfile>;
      return {
        telegramId,
        xp: typeof parsed.xp === "number" && Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0,
        unlockedSlots:
          typeof parsed.unlockedSlots === "number" && Number.isFinite(parsed.unlockedSlots)
            ? Math.min(MAX_VAULT_SLOTS, Math.max(BASE_VAULT_SLOTS, Math.floor(parsed.unlockedSlots)))
            : BASE_VAULT_SLOTS,
        valuedAds: typeof parsed.valuedAds === "number" && Number.isFinite(parsed.valuedAds) ? Math.max(0, Math.floor(parsed.valuedAds)) : 0,
        updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
      };
    } catch {
      return fallback;
    }
  }

  return getProfileMemory().get(telegramId) ?? fallback;
}

async function saveTelegramProfile(profile: TelegramUserProfile): Promise<void> {
  if (redisSettings()) {
    await redis(["SET", profileKey(profile.telegramId), JSON.stringify(profile), "EX", PROFILE_TTL_SECONDS]);
    return;
  }
  const store = getProfileMemory();
  if (store.size >= MAX_MEMORY_PROFILES && !store.has(profile.telegramId)) {
    const firstKey = store.keys().next().value;
    if (firstKey) store.delete(firstKey);
  }
  store.set(profile.telegramId, profile);
}

export async function recordMonetagPostback(event: MonetagPostbackEvent): Promise<{
  duplicate: boolean;
  credited: boolean;
  profile: TelegramUserProfile | null;
}> {
  let inserted = false;

  if (redisSettings()) {
    const res = await redis<string | null>([
      "SET",
      eventKey(event.ymid),
      JSON.stringify(event),
      "EX",
      EVENT_TTL_SECONDS,
      "NX",
    ]);
    inserted = res === "OK";
  } else {
    const store = getEventMemory();
    const cutoff = Date.now() - EVENT_TTL_SECONDS * 1000;
    for (const [key, value] of store) {
      if (value.receivedAt <= cutoff) store.delete(key);
    }
    if (!store.has(event.ymid)) {
      if (store.size >= MAX_MEMORY_EVENTS) {
        const oldestKey = store.keys().next().value;
        if (oldestKey) store.delete(oldestKey);
      }
      store.set(event.ymid, event);
      inserted = true;
    }
  }

  if (!inserted) {
    return { duplicate: true, credited: false, profile: null };
  }

  const credited = event.rewardEventType === "valued";
  if (!credited || !event.telegramId) {
    return { duplicate: false, credited, profile: null };
  }

  const reward = parseRewardPlacement(event.requestVar, event.ymid);
  const current = await getTelegramProfile(event.telegramId);
  const next: TelegramUserProfile = {
    telegramId: event.telegramId,
    xp: current.xp + (reward?.xp ?? 50),
    unlockedSlots: reward?.unlockSlot
      ? Math.min(MAX_VAULT_SLOTS, current.unlockedSlots + 1)
      : current.unlockedSlots,
    valuedAds: current.valuedAds + 1,
    updatedAt: Date.now(),
  };
  await saveTelegramProfile(next);

  return { duplicate: false, credited: true, profile: next };
}

export async function getMonetagEvent(ymid: string): Promise<MonetagPostbackEvent | null> {
  if (!isValidYmid(ymid)) return null;
  if (redisSettings()) {
    const raw = await redis<string | null>(["GET", eventKey(ymid)]);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as MonetagPostbackEvent;
    } catch {
      return null;
    }
  }
  const store = getEventMemory();
  const existing = store.get(ymid) ?? null;
  if (!existing) return null;
  if (existing.receivedAt <= Date.now() - EVENT_TTL_SECONDS * 1000) {
    store.delete(ymid);
    return null;
  }
  return existing;
}
