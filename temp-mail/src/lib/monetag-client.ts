"use client";

export interface TelegramWebAppThemeParams {
  bg_color?: string;
  secondary_bg_color?: string;
  text_color?: string;
  hint_color?: string;
  button_color?: string;
  button_text_color?: string;
  header_bg_color?: string;
}

export interface TelegramWebAppHaptic {
  impactOccurred?: (style: "light" | "medium" | "heavy" | "rigid" | "soft") => void;
  notificationOccurred?: (type: "error" | "success" | "warning") => void;
  selectionChanged?: () => void;
}

export interface TelegramWebAppBackButton {
  isVisible?: boolean;
  show?: () => void;
  hide?: () => void;
  onClick?: (cb: () => void) => void;
  offClick?: (cb: () => void) => void;
}

export interface TelegramWebAppInstance {
  initData?: string;
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      language_code?: string;
      is_premium?: boolean;
    };
    start_param?: string;
  };
  platform?: string;
  version?: string;
  colorScheme?: "light" | "dark";
  themeParams?: TelegramWebAppThemeParams;
  HapticFeedback?: TelegramWebAppHaptic;
  BackButton?: TelegramWebAppBackButton;
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openLink?: (url: string) => void;
  openTelegramLink?: (url: string) => void;
  onEvent?: (eventType: string, cb: () => void) => void;
  offEvent?: (eventType: string, cb: () => void) => void;
}

export interface MonetagAdResult {
  reward_event_type?: "valued" | "non_valued" | string;
  request_var?: string;
  ymid?: string;
}

export interface MonetagInAppSettings {
  frequency: number;
  capping: number;
  interval: number;
  timeout: number;
  everyPage?: boolean;
}

export type MonetagShowOptions =
  | {
      type?: "end" | "preload" | "pop";
      ymid?: string;
      requestVar?: string;
    }
  | {
      type: "inApp";
      inAppSettings: MonetagInAppSettings;
    };

export type MonetagShowFn = (options?: MonetagShowOptions | "pop") => Promise<MonetagAdResult | void>;

export function getTelegramWebApp(): TelegramWebAppInstance | null {
  if (typeof window === "undefined") return null;
  const tg = (window as unknown as { Telegram?: { WebApp?: TelegramWebAppInstance } }).Telegram?.WebApp;
  return tg ?? null;
}

export function isRunningInsideTelegram(tg: TelegramWebAppInstance | null): boolean {
  if (!tg) return false;
  return Boolean(tg.initData || tg.initDataUnsafe?.user?.id || (tg.platform && tg.platform !== "unknown"));
}

export function getMonetagShowFn(zoneId: string): MonetagShowFn | null {
  if (typeof window === "undefined" || !/^\d{4,12}$/.test(zoneId)) return null;
  const fn = (window as unknown as Record<string, unknown>)[`show_${zoneId}`];
  return typeof fn === "function" ? (fn as MonetagShowFn) : null;
}

export function generateClientYmid(userId: number | string | null | undefined, placement: string): string {
  const safePlacement = placement.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) || "boost";
  const prefix = userId && /^\d{1,20}$/.test(String(userId)) ? `tg${userId}` : "anon";
  let nonce = "";
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  } else {
    nonce = Math.random().toString(16).slice(2, 14).padEnd(12, "0");
  }
  return `${prefix}_${safePlacement}_${nonce}`.slice(0, 64);
}

export const DEFAULT_INAPP_SETTINGS: MonetagInAppSettings = {
  frequency: 2,
  capping: 0.25, // 15 minutes
  interval: 60, // minimum 60 seconds between automatic ads
  timeout: 15, // 15s initial delay so user can grab their email first
  everyPage: false,
};

export function initMonetagInApp(zoneId: string, settings: MonetagInAppSettings = DEFAULT_INAPP_SETTINGS): boolean {
  const show = getMonetagShowFn(zoneId);
  if (!show) return false;
  try {
    void show({ type: "inApp", inAppSettings: settings }).catch(() => {
      /* In-App interstitial no-fill is non-fatal. */
    });
    return true;
  } catch {
    return false;
  }
}

export async function preloadMonetagRewarded(zoneId: string, ymid: string, requestVar: string): Promise<boolean> {
  const show = getMonetagShowFn(zoneId);
  if (!show) return false;
  try {
    await show({ type: "preload", ymid, requestVar });
    return true;
  } catch {
    return false;
  }
}

export type MonetagTriggerOutcome =
  | { ok: true; rewardEventType: "valued" | "unknown"; raw: MonetagAdResult | void }
  | { ok: false; reason: "not_loaded" | "non_valued" | "no_fill" };

export async function triggerMonetagReward(
  zoneId: string,
  format: "interstitial" | "popup",
  ymid: string,
  requestVar: string,
): Promise<MonetagTriggerOutcome> {
  const show = getMonetagShowFn(zoneId);
  if (!show) return { ok: false, reason: "not_loaded" };

  try {
    const result =
      format === "popup"
        ? await show({ type: "pop", ymid, requestVar })
        : await show({ ymid, requestVar });

    const rewardType = typeof result === "object" && result !== null ? result.reward_event_type : undefined;
    if (rewardType === "non_valued") {
      return { ok: false, reason: "non_valued" };
    }
    return {
      ok: true,
      rewardEventType: rewardType === "valued" ? "valued" : "unknown",
      raw: result,
    };
  } catch {
    return { ok: false, reason: "no_fill" };
  }
}
