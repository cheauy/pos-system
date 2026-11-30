import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import ts from "typescript";
import * as React from "react";
import * as jsx from "react/jsx-runtime";
import * as icons from "lucide-react";
import { createRoot } from "react-dom/client";
import nextConfig from "../next.config.ts";
import * as config from "../src/lib/config.ts";
import * as i18n from "../src/lib/i18n.ts";
import * as tgI18n from "../src/lib/tg-i18n.ts";
import * as monetag from "../src/lib/monetag.ts";
import * as monetagClient from "../src/lib/monetag-client.ts";
import { createMonetagYmid, verifyTelegramInitData } from "../src/lib/telegram.ts";
import { GET as monetagPostbackGET } from "../src/app/api/monetag/postback/route.ts";
import { POST as tgSessionPOST } from "../src/app/api/tg/session/route.ts";
import { GET as tgRewardGET } from "../src/app/api/tg/reward/route.ts";
import { POST as tgWebhookPOST } from "../src/app/api/tg/webhook/route.ts";

function signInitData(fields, botToken) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    params.set(key, typeof value === "string" ? value : JSON.stringify(value));
  }
  const checkString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secretKey).update(checkString).digest("hex");
  params.set("hash", hash);
  return params.toString();
}

function compileTsx(path, imports) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", code)(
    (name) => {
      if (!(name in imports)) throw new Error(`Unexpected import ${name}`);
      return imports[name];
    },
    mod,
    mod.exports,
  );
  return mod.exports;
}

function resetStores() {
  globalThis.__monetagEvents?.clear();
  globalThis.__tgProfiles?.clear();
  globalThis.__inboxRateLimits?.clear();
}

test("verifyTelegramInitData validates HMAC-SHA256 signatures, expiry, and tampering", () => {
  const botToken = "123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPP";
  const now = 1_796_000_000;
  const initData = signInitData(
    {
      auth_date: String(now - 30),
      query_id: "AAHdF6IQAAAAAN0XohDhrOrc",
      user: { id: 987654321, first_name: "Dara", username: "dara_km", language_code: "km", is_premium: true },
    },
    botToken,
  );

  const valid = verifyTelegramInitData(initData, botToken, 3600, now);
  assert.equal(valid.valid, true);
  assert.equal(valid.user.id, 987654321);
  assert.equal(valid.user.first_name, "Dara");
  assert.equal(valid.user.username, "dara_km");
  assert.equal(valid.user.is_premium, true);

  // Wrong bot token fails
  assert.equal(verifyTelegramInitData(initData, "999999:WRONG_TOKEN", 3600, now).valid, false);

  // Tampered payload fails
  const tampered = initData.replace("Dara", "Evil");
  assert.equal(verifyTelegramInitData(tampered, botToken, 3600, now).valid, false);

  // Expired auth_date fails
  const expired = verifyTelegramInitData(initData, botToken, 10, now);
  assert.equal(expired.valid, false);
  assert.match(expired.reason, /Expired/);

  // Future auth_date fails
  const futureInitData = signInitData({ auth_date: String(now + 600), user: { id: 1, first_name: "A" } }, botToken);
  assert.equal(verifyTelegramInitData(futureInitData, botToken, 3600, now).valid, false);
});

test("Monetag config sanitizers, ymid generator, and placement matching enforce strict formats", () => {
  assert.equal(monetag.sanitizeZoneId(" 9876543 "), "9876543");
  assert.equal(monetag.sanitizeZoneId("123"), "");
  assert.equal(monetag.sanitizeZoneId("9876543<script>"), "");

  const prevZone = process.env.NEXT_PUBLIC_MONETAG_ZONE_ID;
  delete process.env.NEXT_PUBLIC_MONETAG_ZONE_ID;
  try {
    const defaults = monetag.getMonetagPublicConfig();
    assert.equal(defaults.zoneId, "12388963");
    assert.equal(defaults.sdkUrl, "https://libtl.com/sdk.js");
    assert.equal(defaults.inAppEnabled, true);
  } finally {
    if (prevZone !== undefined) process.env.NEXT_PUBLIC_MONETAG_ZONE_ID = prevZone;
  }

  assert.equal(monetag.sanitizeMonetagSdkUrl("//libtl.com/sdk.js"), "https://libtl.com/sdk.js");
  assert.equal(monetag.sanitizeMonetagSdkUrl("https://cdn.example.com/sdk.js"), "https://cdn.example.com/sdk.js");
  assert.equal(monetag.sanitizeMonetagSdkUrl("javascript:alert(1)"), monetag.DEFAULT_MONETAG_SDK_URL);
  assert.equal(monetag.sanitizeMonetagSdkUrl("http://insecure.example.com/sdk.js"), monetag.DEFAULT_MONETAG_SDK_URL);

  const ymid = createMonetagYmid(123456, "unlock_inbox_slot");
  assert.match(ymid, /^tg123456_unlock_inbox_slot_[a-f0-9]{12}$/);
  assert.ok(!ymid.includes("@") && ymid.length <= 64);

  // Standard requestVar and Monetag Rewarded Popup prefixed <zone_id>_<requestVar>
  assert.equal(monetag.parseRewardPlacement("super_timer_boost")?.xp, 100);
  assert.equal(monetag.parseRewardPlacement("9876543_sponsor_popup_boost")?.xp, 60);
  assert.equal(monetag.parseRewardPlacement("", ymid)?.unlockSlot, true);
});

test("Monetag postback route authenticates, deduplicates idempotently, ignores non_valued, and syncs TG session/reward", async () => {
  resetStores();
  const prevEnv = {
    MONETAG_POSTBACK_SECRET: process.env.MONETAG_POSTBACK_SECRET,
    NEXT_PUBLIC_MONETAG_ZONE_ID: process.env.NEXT_PUBLIC_MONETAG_ZONE_ID,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    KV_REST_API_URL: process.env.KV_REST_API_URL,
  };
  const botToken = "555555555:TEST_TOKEN_FOR_UNIT_TESTS_ONLY";
  process.env.MONETAG_POSTBACK_SECRET = "super-secret-monetag-key";
  process.env.NEXT_PUBLIC_MONETAG_ZONE_ID = "9876543";
  process.env.TELEGRAM_BOT_TOKEN = botToken;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.KV_REST_API_URL;

  try {
    // 1. Unauthorized secret -> 401
    const unauth = await monetagPostbackGET(
      new Request("https://temp-mailbox.app/api/monetag/postback?secret=wrong&ymid=tg42_unlock_inbox_slot_abcdef123456&zone_id=9876543&reward_event_type=valued"),
    );
    assert.equal(unauth.status, 401);

    // 2. Mismatched zone_id -> 403
    const badZone = await monetagPostbackGET(
      new Request("https://temp-mailbox.app/api/monetag/postback?secret=super-secret-monetag-key&ymid=tg42_unlock_inbox_slot_abcdef123456&zone_id=1111111&reward_event_type=valued"),
    );
    assert.equal(badZone.status, 403);

    // 3. Invalid ymid -> 400
    const badYmid = await monetagPostbackGET(
      new Request("https://temp-mailbox.app/api/monetag/postback?secret=super-secret-monetag-key&ymid=bad@email.com&zone_id=9876543&reward_event_type=valued"),
    );
    assert.equal(badYmid.status, 400);

    // 4. Valid valued postback credits slot + 120 XP
    const ymidValued = "tg42_unlock_inbox_slot_abcdef123456";
    const okRes = await monetagPostbackGET(
      new Request(
        `https://temp-mailbox.app/api/monetag/postback?secret=super-secret-monetag-key&ymid=${ymidValued}&zone_id=9876543&event_type=impression&reward_event_type=valued&request_var=unlock_inbox_slot&telegram_id=42&estimated_price=0.0042100`,
      ),
    );
    assert.equal(okRes.status, 200);
    assert.deepEqual(await okRes.json(), { status: "ok", credited: true, duplicate: false, rewardEventType: "valued" });

    // 5. Duplicate retry returns 200 without double crediting
    const dupRes = await monetagPostbackGET(
      new Request(
        `https://temp-mailbox.app/api/monetag/postback?secret=super-secret-monetag-key&ymid=${ymidValued}&zone_id=9876543&event_type=impression&reward_event_type=valued&request_var=unlock_inbox_slot&telegram_id=42&estimated_price=0.0042100`,
      ),
    );
    assert.equal(dupRes.status, 200);
    assert.deepEqual(await dupRes.json(), { status: "ok", credited: false, duplicate: true, rewardEventType: "valued" });

    // 6. non_valued postback returns 200 and does NOT credit
    const nonValuedRes = await monetagPostbackGET(
      new Request(
        "https://temp-mailbox.app/api/monetag/postback?secret=super-secret-monetag-key&ymid=tg42_super_timer_boost_112233445566&zone_id=9876543&reward_event_type=non_valued&request_var=super_timer_boost&telegram_id=42",
      ),
    );
    assert.equal(nonValuedRes.status, 200);
    assert.deepEqual(await nonValuedRes.json(), { status: "ok", credited: false, duplicate: false, rewardEventType: "non_valued" });

    // 7. /api/tg/session verifies signed initData and returns exact synced profile (no double credit!)
    const signed = signInitData(
      { auth_date: String(Math.floor(Date.now() / 1000)), user: { id: 42, first_name: "Sokha", username: "sokha" } },
      botToken,
    );
    const sessionRes = await tgSessionPOST(
      new Request("https://temp-mailbox.app/api/tg/session", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.10" },
        body: JSON.stringify({ initData: signed }),
      }),
    );
    assert.equal(sessionRes.status, 200);
    const sessionData = await sessionRes.json();
    assert.equal(sessionData.authenticated, true);
    assert.equal(sessionData.profile.xp, 120);
    assert.equal(sessionData.profile.unlockedSlots, 2);
    assert.equal(sessionData.profile.valuedAds, 1);

    // 8. /api/tg/reward exposes profile ONLY to matching authenticated Telegram user, and never leaks estimatedPrice
    const rewardAnon = await tgRewardGET(
      new Request(`https://temp-mailbox.app/api/tg/reward?ymid=${ymidValued}`, { headers: { "x-forwarded-for": "203.0.113.11" } }),
    );
    const rewardAnonBody = await rewardAnon.json();
    assert.equal(rewardAnonBody.credited, true);
    assert.equal(rewardAnonBody.profile, null);
    assert.equal("estimatedPrice" in rewardAnonBody, false);

    const rewardAuthed = await tgRewardGET(
      new Request(`https://temp-mailbox.app/api/tg/reward?ymid=${ymidValued}`, {
        headers: { "x-forwarded-for": "203.0.113.12", "x-telegram-init-data": signed },
      }),
    );
    const rewardAuthedBody = await rewardAuthed.json();
    assert.equal(rewardAuthedBody.credited, true);
    assert.equal(rewardAuthedBody.profile.unlockedSlots, 2);
  } finally {
    for (const [key, value] of Object.entries(prevEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    resetStores();
  }
});

test("Telegram Bot webhook authenticates secret token and replies to /start with /tg web_app button", async () => {
  const prevToken = process.env.TELEGRAM_BOT_TOKEN;
  const prevSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const originalFetch = globalThis.fetch;
  process.env.TELEGRAM_BOT_TOKEN = "777777:BOT_TOKEN";
  process.env.TELEGRAM_WEBHOOK_SECRET = "tg-hook-secret";
  const sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return Response.json({ ok: true });
  };

  try {
    const unauthorized = await tgWebhookPOST(
      new Request("https://temp-mailbox.app/api/tg/webhook", {
        method: "POST",
        headers: { "x-telegram-bot-api-secret-token": "bad" },
        body: JSON.stringify({ message: { chat: { id: 1001 }, text: "/start" } }),
      }),
    );
    assert.equal(unauthorized.status, 401);
    assert.equal(sent.length, 0);

    const startRes = await tgWebhookPOST(
      new Request("https://temp-mailbox.app/api/tg/webhook", {
        method: "POST",
        headers: { "x-telegram-bot-api-secret-token": "tg-hook-secret" },
        body: JSON.stringify({ message: { chat: { id: 1001 }, text: "/start" } }),
      }),
    );
    assert.equal(startRes.status, 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, "https://api.telegram.org/bot777777:BOT_TOKEN/sendMessage");
    assert.equal(sent[0].body.chat_id, 1001);
    assert.equal(sent[0].body.reply_markup.inline_keyboard[0][0].web_app.url, "https://temp-mailbox.app/tg");

    // Non-command message does not trigger sendMessage
    const chatRes = await tgWebhookPOST(
      new Request("https://temp-mailbox.app/api/tg/webhook", {
        method: "POST",
        headers: { "x-telegram-bot-api-secret-token": "tg-hook-secret" },
        body: JSON.stringify({ message: { chat: { id: 1001 }, text: "hello there" } }),
      }),
    );
    assert.equal(chatRes.status, 200);
    assert.equal(sent.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (prevToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = prevToken;
    if (prevSecret === undefined) delete process.env.TELEGRAM_WEBHOOK_SECRET;
    else process.env.TELEGRAM_WEBHOOK_SECRET = prevSecret;
  }
});

test("next.config.ts allows Telegram framing on /tg while preserving X-Frame-Options: DENY on web routes", async () => {
  const rules = await nextConfig.headers();
  const tgRule = rules.find((rule) => rule.source === "/tg");
  const tgNestedRule = rules.find((rule) => rule.source === "/tg/:path*");
  const denyRule = rules.find((rule) => rule.headers.some((h) => h.key === "X-Frame-Options" && h.value === "DENY"));

  assert.ok(tgRule && tgNestedRule);
  for (const rule of [tgRule, tgNestedRule]) {
    const csp = rule.headers.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    assert.match(csp, /frame-ancestors 'self' https:\/\/web\.telegram\.org https:\/\/\*\.telegram\.org https:\/\/t\.me/);
    assert.equal(rule.headers.find((h) => h.key === "X-Robots-Tag")?.value, "noindex, nofollow");
    assert.ok(!rule.headers.some((h) => h.key === "X-Frame-Options"));
  }
  assert.ok(denyRule);
  assert.match(denyRule.source, /tg/);
});

test("TelegramMiniApp renders mobile inbox, unlocks vault slot via Monetag rewarded ad, and blocks non_valued rewards", async (t) => {
  const dom = new JSDOM("<div id='root'></div>", { url: "https://temp-mailbox.app/tg", pretendToBeVisual: true });
  const originals = new Map();
  for (const key of ["window", "document", "localStorage", "navigator", "IS_REACT_ACT_ENVIRONMENT"]) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value: key === "IS_REACT_ACT_ENVIRONMENT" ? true : dom.window[key],
    });
  }

  let tgReadyCalled = false;
  let tgExpandCalled = false;
  dom.window.Telegram = {
    WebApp: {
      initData: "",
      initDataUnsafe: { user: { id: 7007, first_name: "Vanna", language_code: "en" } },
      platform: "ios",
      colorScheme: "light",
      ready: () => { tgReadyCalled = true; },
      expand: () => { tgExpandCalled = true; },
      setHeaderColor: () => {},
      setBackgroundColor: () => {},
      HapticFeedback: { impactOccurred: () => {}, notificationOccurred: () => {} },
      BackButton: { show: () => {}, hide: () => {}, onClick: () => {}, offClick: () => {} },
    },
  };

  const monetagCalls = [];
  let nextRewardOutcome = { reward_event_type: "valued" };
  dom.window.show_9988776 = async (opts) => {
    monetagCalls.push(opts);
    if (opts?.type === "preload" || opts?.type === "inApp") return;
    return nextRewardOutcome;
  };

  const baseImports = {
    react: React,
    "react/jsx-runtime": jsx,
    "lucide-react": icons,
    "next/script": { default: () => null },
    "../lib/config.ts": config,
    "../lib/i18n.ts": i18n,
    "../lib/tg-i18n.ts": tgI18n,
    "../lib/monetag.ts": monetag,
    "../lib/monetag-client.ts": monetagClient,
    "../lib/username.ts": {
      fallbackUsername: () => "dara.sok12",
      fetchRealisticUsername: async () => "lina.chan88",
    },
  };
  const reader = compileTsx("../src/components/EmailReader.tsx", {
    ...baseImports,
    "isomorphic-dompurify": { default: { sanitize: (html) => html } },
  });
  const miniApp = compileTsx("../src/components/TelegramMiniApp.tsx", {
    ...baseImports,
    "next/dynamic": { default: () => reader.default },
    "./Modal": { default: () => null },
  });

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const href = String(url);
    if (href.startsWith("/api/webhook/improvmx")) {
      return Response.json({
        emails: [
          {
            id: "msg-1",
            recipient: "dara.sok12@tumnob.site",
            sender: "verify@example.com",
            subject: "Your code is 007419",
            text: "Use 007419",
            html: "",
            otp_code: "007419",
            timestamp: Date.now(),
          },
        ],
        deliveryReady: true,
      });
    }
    return Response.json({ ok: true });
  };

  const root = createRoot(dom.window.document.getElementById("root"));
  try {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const publicConfig = {
      zoneId: "9988776",
      sdkUrl: "https://libtl.com/sdk.js",
      inAppEnabled: true,
      botUsername: "TempMailboxBot",
      postbackConfigured: false,
      botAuthConfigured: false,
      postbackTemplate: "https://temp-mailbox.app/api/monetag/postback?secret=...",
    };

    await React.act(async () => {
      root.render(React.createElement(miniApp.default, { config: publicConfig }));
    });

    assert.equal(tgReadyCalled, true);
    assert.equal(tgExpandCalled, true);
    assert.equal(dom.window.document.querySelectorAll("iframe").length, 0, "Mini App must not render Adsterra iframes");
    assert.match(dom.window.document.querySelector(".crt-address")?.textContent ?? "", /dara\.sok12@tumnob\.site/);

    // Poll receives email + OTP
    await React.act(async () => t.mock.timers.tick(300));
    assert.match(dom.window.document.body.textContent ?? "", /007419/);

    // Switch to Boosts tab and unlock slot #2 via Rewarded Interstitial
    const navBtns = [...dom.window.document.querySelectorAll(".tg-nav-btn")];
    await React.act(async () => navBtns[1].click());
    const unlockBtn = dom.window.document.querySelector(".tg-boost-unlock_inbox_slot .tg-boost-cta");
    assert.ok(unlockBtn);
    await React.act(async () => unlockBtn.click());

    const rewardCall = monetagCalls.find((c) => c && c.requestVar === "unlock_inbox_slot");
    assert.ok(rewardCall, "Monetag show_9988776 must be called for unlock_inbox_slot");
    assert.match(rewardCall.ymid, /^tg7007_unlock_inbox_slot_/);
    assert.ok(!rewardCall.ymid.includes("@"), "ymid must never contain email addresses");
    assert.equal(dom.window.document.querySelectorAll(".tg-slot-chip:not(.tg-slot-unlock)").length, 2);
    assert.match(dom.window.document.querySelector(".tg-xp-num")?.textContent ?? "", /120 XP/);

    // Non-valued Rewarded Popup must NOT add XP
    nextRewardOutcome = { reward_event_type: "non_valued" };
    await React.act(async () => navBtns[1].click());
    const popupBtn = dom.window.document.querySelector(".tg-boost-sponsor_popup_boost .tg-boost-cta");
    await React.act(async () => popupBtn.click());
    const popCall = monetagCalls.find((c) => c && c.type === "pop");
    assert.ok(popCall);
    assert.match(dom.window.document.querySelector(".tg-xp-num")?.textContent ?? "", /120 XP/);

    // Unconfigured zone disables boost buttons and renders honest setup instructions
    await React.act(async () => {
      root.render(React.createElement(miniApp.default, { config: { ...publicConfig, zoneId: "" } }));
    });
    assert.ok(dom.window.document.querySelector(".tg-setup-card"));
    assert.equal(dom.window.document.querySelector(".tg-boost-super_timer_boost .tg-boost-cta")?.disabled, true);
  } finally {
    await React.act(async () => root.unmount());
    t.mock.timers.reset();
    globalThis.fetch = originalFetch;
    dom.window.close();
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
