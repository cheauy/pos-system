"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Script from "next/script";
import {
  AlertTriangle, ArrowLeft, Check, Clock3, Copy, ExternalLink, Gamepad2, Gift,
  Inbox, Info, KeyRound, Languages, Layers, LoaderCircle, Lock, Mail, Moon,
  Pencil, Plus, RefreshCw, Share2, ShieldAlert, ShieldCheck, Shuffle, Sparkles,
  Sun, Trash2, Trophy, Zap,
} from "lucide-react";
import { EMAIL_TTL, MAIL_DOMAINS, SITE_URL, normalizeEmail, type EmailMessage } from "../lib/config.ts";
import { translations, type Language } from "../lib/i18n.ts";
import {
  BASE_VAULT_SLOTS, MAX_VAULT_SLOTS, REWARD_DEFINITIONS,
  type MonetagPublicConfig, type RewardPlacementId, type TelegramUserProfile,
} from "../lib/monetag.ts";
import {
  generateClientYmid, getMonetagShowFn, getTelegramWebApp, initMonetagInApp,
  isRunningInsideTelegram, preloadMonetagRewarded, triggerMonetagReward,
} from "../lib/monetag-client.ts";
import { tgTranslations } from "../lib/tg-i18n.ts";
import { fallbackUsername, fetchRealisticUsername } from "../lib/username.ts";
import Modal from "./Modal";

const EmailReader = dynamic(() => import("./EmailReader"), { ssr: false });

const subscribe = () => () => {};
const STORAGE = "temp-mailbox:tg:v1:";
const API = "/api/webhook/improvmx";
const DOMAIN = MAIL_DOMAINS[0];
const MAX_EXTENDED_TTL = 60 * 60 * 1000;
const XP_PER_LEVEL = 100;

type TabId = "inbox" | "boosts" | "info";
type Theme = "light" | "dark";
type SdkState = "unconfigured" | "loading" | "ready" | "error";

interface InboxSlot {
  username: string;
  expiresAt: number;
  totalMs: number;
}

interface TgUserInfo {
  id: number;
  firstName: string;
  username: string | null;
  verified: boolean;
}

function readSetting(key: string): string | null {
  try {
    return localStorage.getItem(STORAGE + key);
  } catch {
    return null;
  }
}

function saveSetting(key: string, value: string): void {
  try {
    localStorage.setItem(STORAGE + key, value);
  } catch {
    /* Storage stays optional inside restricted WebViews. */
  }
}

function readInitialSlots(): InboxSlot[] {
  const now = Date.now();
  const raw = readSetting("slots");
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<InboxSlot>[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const clean = parsed
          .slice(0, MAX_VAULT_SLOTS)
          .map((item) => {
            const username = typeof item.username === "string" && normalizeEmail(`${item.username}@${DOMAIN}`)
              ? item.username.toLowerCase()
              : fallbackUsername();
            const parsedExp = typeof item.expiresAt === "number" && Number.isFinite(item.expiresAt) ? item.expiresAt : now + EMAIL_TTL;
            const expiresAt = parsedExp > now && parsedExp <= now + MAX_EXTENDED_TTL ? parsedExp : now + EMAIL_TTL;
            const totalMs =
              typeof item.totalMs === "number" && Number.isFinite(item.totalMs) && item.totalMs >= EMAIL_TTL
                ? Math.min(MAX_EXTENDED_TTL, item.totalMs)
                : Math.max(EMAIL_TTL, expiresAt - now);
            return { username, expiresAt, totalMs };
          });
        if (clean.length > 0) return clean;
      }
    } catch {
      /* Fall back to fresh slot. */
    }
  }
  return [{ username: fallbackUsername(), expiresAt: now + EMAIL_TTL, totalMs: EMAIL_TTL }];
}

function readInitialNumber(key: string, fallback: number, min: number, max: number): number {
  const parsed = Number(readSetting(key));
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? Math.floor(parsed) : fallback;
}

function hapticImpact(style: "light" | "medium" | "heavy" = "light") {
  try {
    getTelegramWebApp()?.HapticFeedback?.impactOccurred?.(style);
  } catch {
    /* Optional outside Telegram. */
  }
}

function hapticNotify(type: "success" | "warning" | "error") {
  try {
    getTelegramWebApp()?.HapticFeedback?.notificationOccurred?.(type);
  } catch {
    /* Optional outside Telegram. */
  }
}

function MiniTimer({
  expiresAt,
  totalMs,
  label,
  expiredLabel,
  extendLabel,
  boostLabel,
  onExtend,
  onBoost,
  onExpiredChange,
  disabled,
  boostDisabled,
}: {
  expiresAt: number;
  totalMs: number;
  label: string;
  expiredLabel: string;
  extendLabel: string;
  boostLabel: string;
  onExtend: () => void;
  onBoost: () => void;
  onExpiredChange: (expired: boolean) => void;
  disabled: boolean;
  boostDisabled: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const maxSpan = Math.max(EMAIL_TTL, totalMs);
  const remainingMs = Math.min(maxSpan, Math.max(0, expiresAt - now));
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const isExpired = totalSeconds === 0;
  useEffect(() => {
    onExpiredChange(isExpired);
  }, [isExpired, onExpiredChange]);

  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  const percent = Math.max(0, Math.min(100, (remainingMs / maxSpan) * 100));
  const state = isExpired ? "expired" : totalSeconds <= 120 ? "warning" : "active";

  return (
    <div className="tg-timer" data-state={state}>
      <div className="tg-timer-row">
        <div className="tg-timer-meta">
          <span className="energy-label">
            <Clock3 size={13} />
            {isExpired ? expiredLabel : label}
          </span>
          <strong className="tg-clock" role="timer" aria-live="off">
            {minutes}:{seconds}
          </strong>
        </div>
        <div className="tg-timer-actions">
          <button type="button" className="arcade-btn arcade-btn-amber tg-btn-xs" onClick={onExtend} disabled={disabled}>
            <Clock3 size={12} />
            <span>{extendLabel}</span>
          </button>
          <button type="button" className="arcade-btn arcade-btn-primary tg-btn-xs" onClick={onBoost} disabled={boostDisabled}>
            <Zap size={13} />
            <span>{boostLabel}</span>
          </button>
        </div>
      </div>
      <div className="energy-bar-shell tg-energy-bar" aria-hidden="true">
        <div className="energy-bar-fill" data-state={state} style={{ width: `${percent}%` }} />
        <div className="energy-bar-segments" />
      </div>
    </div>
  );
}

function MiniAppWorkspace({ config }: { config: MonetagPublicConfig }) {
  const [slots, setSlots] = useState<InboxSlot[]>(() => readInitialSlots());
  const [unlockedSlots, setUnlockedSlots] = useState<number>(() =>
    Math.max(readInitialSlots().length, readInitialNumber("unlockedSlots", BASE_VAULT_SLOTS, BASE_VAULT_SLOTS, MAX_VAULT_SLOTS)),
  );
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [editingName, setEditingName] = useState(false);
  const [expired, setExpired] = useState(false);
  const [tab, setTab] = useState<TabId>("inbox");
  const [language, setLanguage] = useState<Language>(() => {
    const saved = readSetting("language");
    if (saved === "en" || saved === "km") return saved;
    const tgLang = getTelegramWebApp()?.initDataUnsafe?.user?.language_code;
    if (tgLang && tgLang.toLowerCase().startsWith("en")) return "en";
    return "km";
  });
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = readSetting("theme");
    if (saved === "light" || saved === "dark") return saved;
    return getTelegramWebApp()?.colorScheme === "dark" ? "dark" : "light";
  });
  const [xp, setXp] = useState<number>(() => readInitialNumber("xp", 0, 0, 1_000_000));
  const [boostCount, setBoostCount] = useState<number>(() => readInitialNumber("boosts", 0, 0, 100_000));
  const [xpToast, setXpToast] = useState<{ id: number; text: string; levelUp: boolean } | null>(null);
  const [inbox, setInbox] = useState<{ address: string; emails: EmailMessage[]; ready: boolean | null; now: number }>({
    address: "",
    emails: [],
    ready: null,
    now: 0,
  });
  const [readerId, setReaderId] = useState("");
  const [seenIds, setSeenIds] = useState<Record<string, true>>({});
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "error" | "success" | "info"; text: string } | null>(null);
  const [sdkState, setSdkState] = useState<SdkState>(() => {
    if (!config.zoneId) return "unconfigured";
    return getMonetagShowFn(config.zoneId) ? "ready" : "loading";
  });
  const [adBusyId, setAdBusyId] = useState<RewardPlacementId | null>(null);
  const [adPhase, setAdPhase] = useState<"opening" | "verifying" | null>(null);
  const [tgUser, setTgUser] = useState<TgUserInfo | null>(() => {
    const unsafeUser = getTelegramWebApp()?.initDataUnsafe?.user;
    if (!unsafeUser?.id) return null;
    return {
      id: unsafeUser.id,
      firstName: unsafeUser.first_name || "Player",
      username: unsafeUser.username ?? null,
      verified: false,
    };
  });
  const [inTelegram, setInTelegram] = useState<boolean>(() => isRunningInsideTelegram(getTelegramWebApp()));

  const requestRef = useRef<AbortController | null>(null);
  const foregroundRef = useRef(false);
  const lockedRef = useRef(false);
  const genLockRef = useRef(false);
  const inAppStartedRef = useRef(false);
  const preloadedRef = useRef<{ ymid: string; placement: RewardPlacementId } | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeSlotIndex = Math.min(activeSlot, Math.max(0, slots.length - 1));
  const currentSlot = slots[safeSlotIndex] ?? slots[0];
  const email = normalizeEmail(`${currentSlot.username}@${DOMAIN}`);
  const emails = inbox.address === email ? inbox.emails.filter((item) => item.timestamp > inbox.now - EMAIL_TTL) : [];
  const activeEmail = readerId ? emails.find((item) => item.id === readerId) ?? null : null;
  const ready = inbox.address === email ? inbox.ready : null;
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const xpInLevel = xp % XP_PER_LEVEL;

  const t = translations[language];
  const tgT = tgTranslations[language];

  useEffect(() => {
    saveSetting("language", language);
  }, [language]);
  useEffect(() => {
    saveSetting("xp", String(xp));
  }, [xp]);
  useEffect(() => {
    saveSetting("boosts", String(boostCount));
  }, [boostCount]);
  useEffect(() => {
    saveSetting("unlockedSlots", String(unlockedSlots));
  }, [unlockedSlots]);
  useEffect(() => {
    saveSetting("slots", JSON.stringify(slots));
  }, [slots]);

  useEffect(() => {
    saveSetting("theme", theme);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = theme;
    }
    const tg = getTelegramWebApp();
    if (tg) {
      const bgHex = theme === "dark" ? "#0c1024" : "#f1f4ff";
      const headerHex = theme === "dark" ? "#161c3a" : "#ffffff";
      try {
        tg.setBackgroundColor?.(bgHex);
        tg.setHeaderColor?.(headerHex);
      } catch {
        /* Older Telegram clients ignore custom hex colors. */
      }
    }
  }, [theme]);

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const syncServerProfile = useCallback((profile: TelegramUserProfile | null | undefined) => {
    if (!profile) return;
    setXp((prev) => Math.max(prev, profile.xp));
    setUnlockedSlots((prev) => Math.min(MAX_VAULT_SLOTS, Math.max(prev, profile.unlockedSlots)));
    setBoostCount((prev) => Math.max(prev, profile.valuedAds));
  }, []);

  const verifyTelegramSession = useCallback(
    (initData: string) => {
      if (!initData) return;
      void fetch("/api/tg/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initData }),
        cache: "no-store",
      })
        .then(async (res) => {
          if (!res.ok) return null;
          return (await res.json()) as {
            authenticated: boolean;
            user?: { id: number; firstName: string; username: string | null };
            profile?: TelegramUserProfile | null;
          };
        })
        .then((data) => {
          if (!data?.authenticated || !data.user) return;
          setTgUser({
            id: data.user.id,
            firstName: data.user.firstName,
            username: data.user.username,
            verified: true,
          });
          syncServerProfile(data.profile);
        })
        .catch(() => {
          /* Session verification remains optional when offline. */
        });
    },
    [syncServerProfile],
  );

  const handleTelegramScriptReady = useCallback(() => {
    const tg = getTelegramWebApp();
    if (!tg) return;
    try {
      tg.ready?.();
      tg.expand?.();
    } catch {
      /* Ignore WebView initialization errors outside Telegram. */
    }
    setInTelegram(isRunningInsideTelegram(tg));
    if (tg.initDataUnsafe?.user?.id) {
      const u = tg.initDataUnsafe.user;
      setTgUser((prev) =>
        prev?.verified
          ? prev
          : {
              id: u.id,
              firstName: u.first_name || "Player",
              username: u.username ?? null,
              verified: false,
            },
      );
    }
    if (tg.initData) verifyTelegramSession(tg.initData);
  }, [verifyTelegramSession]);

  useEffect(() => {
    const tg = getTelegramWebApp();
    if (!tg) return;
    try {
      tg.ready?.();
      tg.expand?.();
    } catch {
      /* Ignore WebView initialization errors outside Telegram. */
    }
    if (tg.initData) verifyTelegramSession(tg.initData);
  }, [verifyTelegramSession]);

  // Native Telegram BackButton integration when viewing an email
  useEffect(() => {
    const tg = getTelegramWebApp();
    const backBtn = tg?.BackButton;
    if (!backBtn) return;
    const handleBack = () => {
      hapticImpact("light");
      setReaderId("");
    };
    if (activeEmail) {
      backBtn.onClick?.(handleBack);
      backBtn.show?.();
    } else {
      backBtn.hide?.();
    }
    return () => {
      backBtn.offClick?.(handleBack);
    };
  }, [activeEmail]);

  const queueNextPreload = useCallback(
    (userId: number | null) => {
      if (!config.zoneId) return;
      const ymid = generateClientYmid(userId, "super_timer_boost");
      preloadedRef.current = { ymid, placement: "super_timer_boost" };
      void preloadMonetagRewarded(config.zoneId, ymid, "super_timer_boost");
    },
    [config.zoneId],
  );

  const handleMonetagReady = useCallback(() => {
    if (!config.zoneId) return;
    if (getMonetagShowFn(config.zoneId)) {
      setSdkState("ready");
      if (config.inAppEnabled && !inAppStartedRef.current) {
        inAppStartedRef.current = true;
        initMonetagInApp(config.zoneId);
      }
      queueNextPreload(tgUser?.id ?? null);
    }
  }, [config.inAppEnabled, config.zoneId, queueNextPreload, tgUser?.id]);

  useEffect(() => {
    if (!config.zoneId || sdkState !== "loading") return;
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      if (getMonetagShowFn(config.zoneId)) {
        handleMonetagReady();
        clearInterval(timer);
      } else if (tries >= 20) {
        clearInterval(timer);
      }
    }, 400);
    return () => clearInterval(timer);
  }, [config.zoneId, handleMonetagReady, sdkState]);

  const awardXp = useCallback(
    (points: number) => {
      let leveledUp = false;
      setXp((prev) => {
        const next = prev + points;
        leveledUp = Math.floor(next / XP_PER_LEVEL) > Math.floor(prev / XP_PER_LEVEL);
        return next;
      });
      setXpToast({ id: Date.now(), text: leveledUp ? `+${points} XP · ${t.levelUp}` : `+${points} XP`, levelUp: leveledUp });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setXpToast(null), 1900);
    },
    [t.levelUp],
  );

  const extendCurrentSlot = useCallback(
    (extraMs: number) => {
      setSlots((prev) =>
        prev.map((slot, idx) => {
          if (idx !== safeSlotIndex) return slot;
          const now = Date.now();
          const base = Math.max(slot.expiresAt, now);
          const nextExpires = Math.min(now + MAX_EXTENDED_TTL, base + extraMs);
          const nextTotal = Math.max(EMAIL_TTL, nextExpires - now);
          return { ...slot, expiresAt: nextExpires, totalMs: nextTotal };
        }),
      );
    },
    [safeSlotIndex],
  );

  const refresh = useCallback(async (address: string, background = false) => {
    if (lockedRef.current || (background && foregroundRef.current)) return;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    foregroundRef.current = !background;
    if (!background) {
      hapticImpact("light");
      setBusy(true);
      setFeedback(null);
    }
    try {
      const response = await fetch(`${API}?email=${encodeURIComponent(address)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Inbox request failed");
      const data = (await response.json()) as { emails: EmailMessage[]; deliveryReady: boolean };
      if (controller.signal.aborted) return;
      setInbox({ address, ready: data.deliveryReady, now: Date.now(), emails: data.emails });
    } catch {
      if (!background && !controller.signal.aborted) {
        setFeedback({ kind: "error", text: t.error });
      }
    } finally {
      if (requestRef.current === controller) {
        foregroundRef.current = false;
        if (!background) setBusy(false);
      }
    }
  }, [t.error]);

  useEffect(() => {
    if (!email) return;
    let disposed = false;
    let pollTimer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (disposed) return;
      if (!document.hidden && !lockedRef.current) await refresh(email!, true);
      if (!disposed) pollTimer = setTimeout(poll, 4000);
    }
    pollTimer = setTimeout(poll, 250);
    const onVisibility = () => {
      if (!document.hidden && !lockedRef.current) void refresh(email!, true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      disposed = true;
      clearTimeout(pollTimer);
      requestRef.current?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [email, refresh]);

  async function copyText(value: string, kind: "address" | "otp" | "url") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      hapticNotify("success");
      if (kind === "address") awardXp(50);
      if (kind === "otp") awardXp(30);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(""), 2200);
    } catch {
      hapticNotify("error");
      setFeedback({ kind: "error", text: t.copyError });
    }
  }

  async function freshEmail(skipCooldown = false) {
    if (genLockRef.current) return;
    genLockRef.current = true;
    setGenerating(true);
    hapticImpact("medium");
    try {
      const name = skipCooldown
        ? await fetchRealisticUsername()
        : (await Promise.all([fetchRealisticUsername(), new Promise<void>((resolve) => setTimeout(resolve, 2000))]))[0];
      const now = Date.now();
      setSlots((prev) =>
        prev.map((slot, idx) =>
          idx === safeSlotIndex ? { username: name, expiresAt: now + EMAIL_TTL, totalMs: EMAIL_TTL } : slot,
        ),
      );
      setReaderId("");
      setSeenIds({});
      setFeedback(null);
      if (!skipCooldown) awardXp(25);
    } finally {
      genLockRef.current = false;
      setGenerating(false);
    }
  }

  async function deleteCurrentInbox() {
    if (!email || lockedRef.current) return;
    lockedRef.current = true;
    setDeleting(true);
    requestRef.current?.abort();
    try {
      const response = await fetch(`${API}?email=${encodeURIComponent(email)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Delete failed");
      hapticNotify("warning");
      setInbox({ address: email, emails: [], ready, now: Date.now() });
      const now = Date.now();
      setSlots((prev) =>
        prev.map((slot, idx) => (idx === safeSlotIndex ? { ...slot, expiresAt: now + EMAIL_TTL, totalMs: EMAIL_TTL } : slot)),
      );
      setReaderId("");
      setSeenIds({});
      setConfirmDelete(false);
      setFeedback({ kind: "success", text: t.cleared });
    } catch {
      hapticNotify("error");
      setFeedback({ kind: "error", text: t.error });
    } finally {
      lockedRef.current = false;
      setDeleting(false);
      setBusy(false);
    }
  }

  async function verifyPostbackWithServer(ymid: string): Promise<"valued" | "non_valued" | "pending"> {
    const initData = getTelegramWebApp()?.initData ?? "";
    for (let attempt = 0; attempt < 4; attempt++) {
      await new Promise<void>((resolve) => setTimeout(resolve, 650 + attempt * 500));
      try {
        const res = await fetch(`/api/tg/reward?ymid=${encodeURIComponent(ymid)}`, {
          cache: "no-store",
          headers: initData ? { "x-telegram-init-data": initData } : undefined,
        });
        if (!res.ok) continue;
        const data = (await res.json()) as {
          status: string;
          credited: boolean;
          profile?: TelegramUserProfile | null;
        };
        if (data.profile) syncServerProfile(data.profile);
        if (data.credited || data.status === "valued") return "valued";
        if (data.status === "non_valued") return "non_valued";
      } catch {
        /* Retry next poll tick. */
      }
    }
    return "pending";
  }

  async function applyBoostReward(placementId: RewardPlacementId) {
    const def = REWARD_DEFINITIONS[placementId];
    setBoostCount((prev) => prev + 1);
    awardXp(def.xp);

    if (def.extendMinutes > 0) {
      extendCurrentSlot(def.extendMinutes * 60_000);
    }

    if (def.unlockSlot) {
      const nextCount = Math.min(MAX_VAULT_SLOTS, Math.max(unlockedSlots, slots.length) + 1);
      setUnlockedSlots(nextCount);
      const fresh = await fetchRealisticUsername();
      const now = Date.now();
      setSlots((prev) => {
        if (prev.length >= MAX_VAULT_SLOTS) return prev;
        const updated = [...prev, { username: fresh, expiresAt: now + EMAIL_TTL, totalMs: EMAIL_TTL }];
        setActiveSlot(updated.length - 1);
        return updated;
      });
      setTab("inbox");
    }

    if (def.instantReroll) {
      await freshEmail(true);
      setTab("inbox");
    }

    hapticNotify("success");
    setFeedback({ kind: "success", text: `${tgT.adUnlocked} (+${def.xp} XP)` });
  }

  async function handleMonetagBoost(placementId: RewardPlacementId) {
    if (adBusyId) return;
    if (placementId === "unlock_inbox_slot" && slots.length >= MAX_VAULT_SLOTS) {
      setFeedback({ kind: "info", text: tgT.slotMaxReached });
      return;
    }
    if (!config.zoneId) {
      setTab("boosts");
      setFeedback({ kind: "info", text: tgT.adNotConfigured });
      return;
    }

    const def = REWARD_DEFINITIONS[placementId];
    setAdBusyId(placementId);
    setAdPhase("opening");
    setFeedback(null);
    hapticImpact("medium");

    const usePreloaded =
      def.format === "interstitial" && preloadedRef.current?.placement === placementId ? preloadedRef.current : null;
    const ymid = usePreloaded ? usePreloaded.ymid : generateClientYmid(tgUser?.id ?? null, placementId);
    if (usePreloaded) preloadedRef.current = null;

    try {
      const outcome = await triggerMonetagReward(config.zoneId, def.format, ymid, placementId);

      if (!outcome.ok) {
        hapticNotify("warning");
        if (outcome.reason === "non_valued") {
          setFeedback({ kind: "info", text: tgT.adNonValued });
        } else if (outcome.reason === "not_loaded") {
          setSdkState("error");
          setFeedback({ kind: "error", text: tgT.adNoFill });
        } else {
          setFeedback({ kind: "info", text: tgT.adNoFill });
        }
        return;
      }

      if (config.postbackConfigured) {
        setAdPhase("verifying");
        const serverStatus = await verifyPostbackWithServer(ymid);
        if (serverStatus === "non_valued") {
          hapticNotify("warning");
          setFeedback({ kind: "info", text: tgT.adNonValued });
          return;
        }
        if (serverStatus === "valued" || outcome.rewardEventType === "valued") {
          await applyBoostReward(placementId);
        } else {
          setFeedback({ kind: "info", text: tgT.adNonValued });
        }
      } else {
        await applyBoostReward(placementId);
      }
    } finally {
      setAdBusyId(null);
      setAdPhase(null);
      if (config.zoneId && def.format === "interstitial") {
        queueNextPreload(tgUser?.id ?? null);
      }
    }
  }

  function addFreeOrLockedSlot() {
    if (slots.length < unlockedSlots && slots.length < MAX_VAULT_SLOTS) {
      const now = Date.now();
      const created: InboxSlot = { username: fallbackUsername(), expiresAt: now + EMAIL_TTL, totalMs: EMAIL_TTL };
      setSlots((prev) => {
        const next = [...prev, created];
        setActiveSlot(next.length - 1);
        return next;
      });
      hapticImpact("light");
      return;
    }
    void handleMonetagBoost("unlock_inbox_slot");
  }

  function openExternalUrl(url: string) {
    const tg = getTelegramWebApp();
    if (tg?.openLink) {
      tg.openLink(url);
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function shareMiniApp() {
    const target = config.botUsername ? `https://t.me/${config.botUsername}` : `${SITE_URL}/tg`;
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(target)}&text=${encodeURIComponent("Temp Mailbox — Instant 10-Min OTP Inbox on Telegram")}`;
    const tg = getTelegramWebApp();
    if (tg?.openTelegramLink) {
      tg.openTelegramLink(shareUrl);
      return;
    }
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="tg-shell" lang={language} data-theme={theme}>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" onReady={handleTelegramScriptReady} />
      {config.zoneId && (
        <Script
          id={`monetag-sdk-${config.zoneId}`}
          src={config.sdkUrl}
          data-zone={config.zoneId}
          data-sdk={`show_${config.zoneId}`}
          strategy="afterInteractive"
          onReady={handleMonetagReady}
          onError={() => setSdkState("error")}
        />
      )}

      {/* ── Sticky Compact Mini App HUD ── */}
      <header className="tg-header">
        <div className="tg-header-left">
          <span className="tg-brand-mark" aria-hidden="true">
            <Gamepad2 size={19} />
          </span>
          <div className="tg-brand-copy">
            <div className="tg-brand-row">
              <strong>
                Temp<span>Mailbox</span>
              </strong>
              <span className="tg-env-pill">
                {tgUser?.verified ? tgT.telegramVerified : inTelegram ? tgT.miniAppBadge : tgT.browserPreview}
              </span>
            </div>
            <div className="tg-xp-mini">
              <span className="tg-lvl-chip">
                <Trophy size={10} /> {t.level} {level}
              </span>
              <span className="tg-xp-bar" aria-hidden="true">
                <span className="tg-xp-fill" style={{ width: `${xpInLevel}%` }} />
              </span>
              <span className="tg-xp-num">{xp} XP</span>
            </div>
          </div>
        </div>
        <div className="tg-header-actions">
          <button
            type="button"
            className="tg-icon-btn"
            onClick={() => {
              hapticImpact("light");
              setTheme(theme === "dark" ? "light" : "dark");
            }}
            aria-label={t.theme}
            title={t.theme}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            className="tg-icon-btn tg-lang-btn"
            onClick={() => {
              hapticImpact("light");
              setLanguage(language === "km" ? "en" : "km");
            }}
            aria-label={t.language}
          >
            <Languages size={15} />
            <span>{language === "km" ? "EN" : "ខ្មែរ"}</span>
          </button>
        </div>
        {xpToast && (
          <span key={xpToast.id} className={`hud-xp-toast tg-toast${xpToast.levelUp ? " is-levelup" : ""}`} role="status">
            {xpToast.text}
          </span>
        )}
      </header>

      <main className="tg-main">
        {feedback && (
          <div className={`tg-banner tg-banner-${feedback.kind}`} role={feedback.kind === "error" ? "alert" : "status"}>
            <span>{feedback.text}</span>
          </div>
        )}

        {/* ── TAB 1: INBOX ── */}
        {tab === "inbox" && !activeEmail && (
          <div className="tg-stack">
            {/* Multi-Inbox Vault Switcher */}
            <section className="tg-vault-bar" aria-label={tgT.slotsTitle}>
              <div className="tg-vault-scroll">
                {slots.map((slot, index) => (
                  <button
                    key={`${index}-${slot.username}`}
                    type="button"
                    className={`tg-slot-chip${index === safeSlotIndex ? " is-active" : ""}`}
                    onClick={() => {
                      hapticImpact("light");
                      setActiveSlot(index);
                      setReaderId("");
                      setEditingName(false);
                    }}
                  >
                    <Layers size={12} />
                    <span>
                      {tgT.slotLabel} #{index + 1}
                    </span>
                  </button>
                ))}
                {slots.length < MAX_VAULT_SLOTS && (
                  <button
                    type="button"
                    className="tg-slot-chip tg-slot-unlock"
                    disabled={Boolean(adBusyId)}
                    onClick={addFreeOrLockedSlot}
                  >
                    {adBusyId === "unlock_inbox_slot" ? (
                      <LoaderCircle size={12} className="spin" />
                    ) : slots.length < unlockedSlots ? (
                      <Plus size={12} />
                    ) : (
                      <Lock size={12} />
                    )}
                    <span>{slots.length < unlockedSlots ? `+ ${tgT.slotLabel}` : tgT.unlockSlotShort}</span>
                  </button>
                )}
              </div>
            </section>

            {/* CRT Mail Console */}
            <section className={`generator-card tg-console${expired ? " is-expired" : ""}`} aria-labelledby="tg-console-title">
              <div className="console-head tg-console-head">
                <h1 id="tg-console-title">
                  <Mail size={17} />
                  {t.generator}
                </h1>
                <span className={`console-led${expired ? " is-expired" : ""}`}>
                  <span className="status-dot pulse" />
                  {expired ? t.crtExpired : t.crtOnline}
                </span>
              </div>

              <div
                className={`crt-screen tg-crt${expired ? " is-expired" : ""}`}
                onClick={() => {
                  if (email) void copyText(email, "address");
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && email) {
                    e.preventDefault();
                    void copyText(email, "address");
                  }
                }}
                aria-label={`${t.copy}: ${email ?? t.invalid}`}
              >
                <div className="crt-topbar">
                  <span>{tgT.tapToCopy}</span>
                  <span>{copied === email ? `${t.copied} +50 XP` : `@${DOMAIN}`}</span>
                </div>
                <div className="crt-address-line tg-crt-line">
                  <span className="crt-prompt">&gt;</span>
                  <span className="crt-address">{email ?? t.invalid}</span>
                  <span className="crt-cursor" aria-hidden="true">_</span>
                </div>
              </div>

              {expired && (
                <div className="expired-alert tg-expired" role="alert">
                  <AlertTriangle size={16} />
                  <span>{t.expiredNotice}</span>
                </div>
              )}

              {editingName && (
                <div className="tg-edit-row">
                  <div className="address-input tg-address-input">
                    <input
                      id="tg-username"
                      value={currentSlot.username}
                      disabled={generating}
                      onChange={(event) => {
                        const value = event.target.value.toLowerCase();
                        setSlots((prev) =>
                          prev.map((slot, idx) =>
                            idx === safeSlotIndex ? { ...slot, username: value, expiresAt: Date.now() + EMAIL_TTL, totalMs: EMAIL_TTL } : slot,
                          ),
                        );
                      }}
                      maxLength={64}
                      spellCheck={false}
                      autoCapitalize="none"
                      autoComplete="off"
                      aria-label={t.username}
                      aria-invalid={!email}
                    />
                    <span className="tg-domain-tag">@{DOMAIN}</span>
                  </div>
                  {!email && <p className="field-error">{t.invalid}</p>}
                </div>
              )}

              <div className="tg-actions-grid">
                <button
                  type="button"
                  className={`arcade-btn arcade-btn-primary tg-action-btn${copied === email ? " is-copied" : ""}`}
                  onClick={() => email && void copyText(email, "address")}
                  disabled={!email}
                >
                  {copied === email ? <Check size={17} /> : <Copy size={17} />}
                  <span>{copied === email ? t.copied : t.copy}</span>
                </button>
                <button
                  type="button"
                  className="arcade-btn arcade-btn-cyan tg-action-btn"
                  disabled={generating}
                  aria-busy={generating}
                  onClick={() => void freshEmail(false)}
                >
                  {generating ? <LoaderCircle size={17} className="spin" /> : <Shuffle size={17} />}
                  <span>{t.random}</span>
                </button>
                <button
                  type="button"
                  className="arcade-btn arcade-btn-neutral tg-action-btn"
                  onClick={() => {
                    hapticImpact("light");
                    setEditingName((prev) => !prev);
                  }}
                >
                  <Pencil size={16} />
                  <span>{editingName ? tgT.customDone : tgT.customEdit}</span>
                </button>
                <button
                  type="button"
                  className="arcade-btn arcade-btn-red tg-action-btn"
                  disabled={!email || deleting}
                  onClick={() => {
                    hapticImpact("light");
                    setConfirmDelete(true);
                  }}
                >
                  <Trash2 size={16} />
                  <span>{t.delete}</span>
                </button>
              </div>

              <MiniTimer
                expiresAt={currentSlot.expiresAt}
                totalMs={currentSlot.totalMs}
                label={t.countdownLabel}
                expiredLabel={t.countdownExpired}
                extendLabel={t.extendTen}
                boostLabel={tgT.quickBoost}
                onExtend={() => {
                  hapticImpact("light");
                  extendCurrentSlot(EMAIL_TTL);
                }}
                onBoost={() => void handleMonetagBoost("super_timer_boost")}
                onExpiredChange={setExpired}
                disabled={generating}
                boostDisabled={Boolean(adBusyId) || generating}
              />
            </section>

            {ready === false && <p className="setup-notice">{t.setup}</p>}

            {/* Live Loot Inbox */}
            <section className={`inbox-card tg-inbox-card${expired ? " is-expired" : ""}`} aria-labelledby="tg-inbox-title">
              <div className="inbox-heading tg-inbox-head">
                <h2 id="tg-inbox-title">
                  <Inbox size={18} />
                  {t.inbox}
                  <span className="count-badge">{emails.length}</span>
                </h2>
                <button
                  type="button"
                  className="arcade-btn arcade-btn-mini"
                  disabled={!email || deleting}
                  onClick={() => email && void refresh(email)}
                  aria-label={t.refresh}
                >
                  <RefreshCw size={14} className={busy ? "spin" : ""} />
                  <span>{t.refresh}</span>
                </button>
              </div>

              <div className="live-strip tg-live-strip">
                <span>
                  <span className="status-dot pulse" />
                  {expired ? t.countdownExpired : t.waiting}
                </span>
                <span>{t.interval}</span>
              </div>

              {emails.length > 0 ? (
                <div className="email-list" aria-busy={busy}>
                  {emails.map((message) => {
                    const isNew = !seenIds[message.id];
                    return (
                      <article key={message.id} className="email-row tg-email-row">
                        <button
                          type="button"
                          className="message-open"
                          onClick={() => {
                            hapticImpact("light");
                            setReaderId(message.id);
                            setSeenIds((prev) => (prev[message.id] ? prev : { ...prev, [message.id]: true }));
                          }}
                          aria-label={`${t.open}: ${message.subject || t.noSubject}`}
                        >
                          <span className="sender-avatar">{message.sender.charAt(0).toUpperCase()}</span>
                          <span className="message-summary">
                            <span className="sender-line">
                              <strong>{message.sender}</strong>
                              {isNew && <span className="new-loot-badge">{t.newBadge}</span>}
                            </span>
                            <span className="relative-time">
                              <Clock3 size={12} />
                              {inbox.now - message.timestamp < 60_000
                                ? t.justNow
                                : `${Math.floor((inbox.now - message.timestamp) / 60_000)} ${t.minutesAgo}`}
                            </span>
                            <span className="message-subject">{message.subject || t.noSubject}</span>
                          </span>
                        </button>
                        {message.otp_code && (
                          <button
                            type="button"
                            className="otp-button row-otp"
                            aria-label={`${t.otp}: ${message.otp_code}`}
                            onClick={() => {
                              setSeenIds((prev) => (prev[message.id] ? prev : { ...prev, [message.id]: true }));
                              void copyText(message.otp_code!, "otp");
                            }}
                          >
                            <KeyRound size={15} />
                            <strong>{message.otp_code}</strong>
                            <span>{copied === message.otp_code ? t.copied : t.otp}</span>
                            {copied === message.otp_code ? <Check size={15} /> : <Copy size={15} />}
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-inbox tg-empty">
                  <Inbox size={36} strokeWidth={1.6} />
                  <h3>{expired ? t.countdownExpired : t.empty}</h3>
                  <p>{expired ? t.expiredNotice : t.emptyHint}</p>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ── FULL-SCREEN SANITIZED EMAIL READER ── */}
        {tab === "inbox" && activeEmail && (
          <div className="tg-reader-wrap">
            <button
              type="button"
              className="arcade-btn arcade-btn-neutral tg-back-btn"
              onClick={() => {
                hapticImpact("light");
                setReaderId("");
              }}
            >
              <ArrowLeft size={16} />
              <span>{t.back}</span>
            </button>
            <div className="reader-card tg-reader-card">
              <EmailReader
                email={activeEmail}
                language={language}
                onCopy={(value) => void copyText(value, "otp")}
                copied={copied}
              />
            </div>
          </div>
        )}

        {/* ── TAB 2: MONETAG BOOSTS HUB ── */}
        {tab === "boosts" && (
          <div className="tg-stack">
            <section className="generator-card tg-boosts-hero">
              <div className="tg-boosts-head">
                <div>
                  <span className="eyebrow tg-eyebrow">
                    <Sparkles size={12} /> MONETAG BOOSTS
                  </span>
                  <h1>{tgT.boostsHeading}</h1>
                  <p>{tgT.boostsSub}</p>
                </div>
              </div>

              <div className="tg-stats-grid">
                <div className="tg-stat-box">
                  <span className="tg-stat-label">{t.level}</span>
                  <strong>{level}</strong>
                </div>
                <div className="tg-stat-box">
                  <span className="tg-stat-label">{tgT.vaultSlotsStat}</span>
                  <strong>
                    {slots.length}/{MAX_VAULT_SLOTS}
                  </strong>
                </div>
                <div className="tg-stat-box">
                  <span className="tg-stat-label">{tgT.boostsEarnedStat}</span>
                  <strong>{boostCount}</strong>
                </div>
              </div>

              <div className="tg-sdk-row">
                <span className={`tg-sdk-pill is-${sdkState}`}>
                  <span className="status-dot" />
                  {sdkState === "ready"
                    ? tgT.sdkReady
                    : sdkState === "loading"
                      ? tgT.sdkLoading
                      : sdkState === "error"
                        ? tgT.sdkError
                        : tgT.sdkMissing}
                </span>
                <span className="tg-sdk-pill is-meta">
                  <ShieldCheck size={12} />
                  {config.postbackConfigured ? tgT.postbackVerified : tgT.clientMode}
                </span>
              </div>
            </section>

            <section className="tg-boost-list" aria-label={tgT.boostsHeading}>
              {tgT.boosts.map((item) => {
                const isSlotMax = item.id === "unlock_inbox_slot" && slots.length >= MAX_VAULT_SLOTS;
                const isBusyThis = adBusyId === item.id;
                const isDisabled = Boolean(adBusyId) || isSlotMax || !config.zoneId;
                return (
                  <article key={item.id} className={`tg-boost-card tg-boost-${item.id}`}>
                    <div className="tg-boost-top">
                      <span className="tg-format-tag">{item.formatTag}</span>
                      <span className="powerup-badge">{item.rewardBadge}</span>
                    </div>
                    <h2>{item.title}</h2>
                    <p>{item.desc}</p>
                    <button
                      type="button"
                      className={`arcade-btn ${item.id === "sponsor_popup_boost" ? "arcade-btn-amber" : "arcade-btn-primary"} tg-boost-cta`}
                      disabled={isDisabled}
                      aria-busy={isBusyThis}
                      onClick={() => void handleMonetagBoost(item.id)}
                    >
                      {isBusyThis ? (
                        <>
                          <LoaderCircle size={16} className="spin" />
                          <span>{adPhase === "verifying" ? tgT.adVerifying : tgT.adLoading}</span>
                        </>
                      ) : isSlotMax ? (
                        <>
                          <Check size={16} />
                          <span>{tgT.slotMaxReached}</span>
                        </>
                      ) : (
                        <>
                          <Gift size={16} />
                          <span>{item.cta}</span>
                        </>
                      )}
                    </button>
                  </article>
                );
              })}
            </section>

            {!config.zoneId && (
              <section className="tg-setup-card" aria-labelledby="tg-setup-title">
                <h2 id="tg-setup-title">{tgT.setupTitle}</h2>
                <p>{tgT.setupDesc}</p>
                <ol className="tg-setup-list">
                  {tgT.setupSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <div className="tg-code-box">
                  <code>{config.postbackTemplate}</code>
                </div>
                <button
                  type="button"
                  className="arcade-btn arcade-btn-neutral tg-copy-url-btn"
                  onClick={() => void copyText(config.postbackTemplate, "url")}
                >
                  {copied === config.postbackTemplate ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copied === config.postbackTemplate ? tgT.copiedUrl : tgT.copyPostbackUrl}</span>
                </button>
              </section>
            )}
          </div>
        )}

        {/* ── TAB 3: INFO & SAFETY ── */}
        {tab === "info" && (
          <div className="tg-stack">
            <div className="public-warning-box tg-warning" role="note">
              <ShieldAlert size={20} />
              <p>{t.public}</p>
            </div>

            <section className="generator-card tg-info-card">
              <h2>
                <Gamepad2 size={18} />
                {t.howToPlayTitle}
              </h2>
              <div className="tg-steps-list">
                {t.howToPlay.map((step) => (
                  <div key={step.step} className="tg-step-item">
                    <span className="howto-step">{step.step}</span>
                    <div>
                      <strong>{step.title}</strong>
                      <p>{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="generator-card tg-info-card">
              <h2>
                <ShieldCheck size={18} />
                {tgT.infoMonetagTitle}
              </h2>
              <p className="tg-info-prose">{tgT.infoMonetagBody}</p>
              <div className="tg-info-links">
                <button
                  type="button"
                  className="arcade-btn arcade-btn-primary tg-info-btn"
                  onClick={() => openExternalUrl(SITE_URL)}
                >
                  <ExternalLink size={16} />
                  <span>{tgT.openWebApp}</span>
                </button>
                <button
                  type="button"
                  className="arcade-btn arcade-btn-cyan tg-info-btn"
                  onClick={shareMiniApp}
                >
                  <Share2 size={16} />
                  <span>{tgT.openBotShare}</span>
                </button>
              </div>
              <div className="tg-policy-inline">
                <button type="button" className="tg-text-link" onClick={() => openExternalUrl(`${SITE_URL}/privacy-policy`)}>
                  {t.privacy}
                </button>
                <button type="button" className="tg-text-link" onClick={() => openExternalUrl("https://monetag.com/privacy-policy/")}>
                  Monetag Privacy
                </button>
                <button type="button" className="tg-text-link" onClick={() => openExternalUrl(`${SITE_URL}/terms-of-service`)}>
                  {t.terms}
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* ── Fixed Mobile Bottom Navigation ── */}
      <nav className="tg-bottom-nav" aria-label="Mini App Navigation">
        <button
          type="button"
          className={`tg-nav-btn${tab === "inbox" ? " is-active" : ""}`}
          aria-current={tab === "inbox" ? "page" : undefined}
          onClick={() => {
            hapticImpact("light");
            setTab("inbox");
          }}
        >
          <span className="tg-nav-icon">
            <Inbox size={20} />
            {emails.length > 0 && <span className="tg-nav-badge">{emails.length}</span>}
          </span>
          <span>{tgT.tabInbox}</span>
        </button>

        <button
          type="button"
          className={`tg-nav-btn${tab === "boosts" ? " is-active" : ""}`}
          aria-current={tab === "boosts" ? "page" : undefined}
          onClick={() => {
            hapticImpact("light");
            setTab("boosts");
            setReaderId("");
          }}
        >
          <span className="tg-nav-icon">
            <Zap size={20} />
          </span>
          <span>{tgT.tabBoosts}</span>
        </button>

        <button
          type="button"
          className={`tg-nav-btn${tab === "info" ? " is-active" : ""}`}
          aria-current={tab === "info" ? "page" : undefined}
          onClick={() => {
            hapticImpact("light");
            setTab("info");
            setReaderId("");
          }}
        >
          <span className="tg-nav-icon">
            <Info size={20} />
          </span>
          <span>{tgT.tabInfo}</span>
        </button>
      </nav>

      {confirmDelete && (
        <Modal title={t.delete} closeLabel={t.close} onClose={() => { if (!deleting) setConfirmDelete(false); }}>
          <p>{t.confirmDelete}</p>
          <div className="modal-actions">
            <button type="button" className="arcade-btn arcade-btn-neutral" disabled={deleting} onClick={() => setConfirmDelete(false)}>
              {t.cancel}
            </button>
            <button type="button" className="arcade-btn arcade-btn-red" disabled={deleting} onClick={() => void deleteCurrentInbox()}>
              {deleting && <LoaderCircle size={15} className="spin" />}
              {t.confirm}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function TelegramMiniApp({ config }: { config: MonetagPublicConfig }) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return hydrated ? (
    <MiniAppWorkspace config={config} />
  ) : (
    <main className="boot-screen">
      <Gamepad2 size={36} />
      <h1>Temp Mailbox</h1>
      <p>កំពុងចាប់ផ្ដើម Telegram Mini App… / Booting Telegram Mini App…</p>
    </main>
  );
}
