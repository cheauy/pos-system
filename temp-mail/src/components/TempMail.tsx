"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle, Check, ChevronDown, Clock3, Copy, Gamepad2, Inbox, KeyRound, Languages,
  LoaderCircle, Mail, Moon, Plus, RefreshCw, ScrollText, ShieldAlert, Shuffle, Sparkles,
  Sun, Trash2, Trophy, Volume2, VolumeX, Zap,
} from "lucide-react";
import { EMAIL_TTL, MAIL_DOMAINS, normalizeEmail, type EmailMessage } from "../lib/config.ts";
import { translations, type Language } from "../lib/i18n.ts";
import { fallbackUsername, fetchRealisticUsername } from "../lib/username.ts";
import AdSlot from "./AdSlot";
import Modal from "./Modal";

const EmailReader = dynamic(() => import("./EmailReader"), { ssr: false });
const subscribe = () => () => {};
const STORAGE = "temp-mailbox:v1:";
const API = "/api/webhook/improvmx";
const DOMAIN = MAIL_DOMAINS[0];
const MAX_EXTENDED_TTL = 60 * 60 * 1000;
const XP_PER_LEVEL = 100;
const SSR_USERNAME = "dara.sok10";

type SoundKind = "copy" | "otp" | "powerup" | "delete" | "click" | "levelup";
type Theme = "light" | "dark";

let sharedAudio: AudioContext | null = null;

function playBlip(kind: SoundKind, enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudio) sharedAudio = new AudioCtx();
    if (sharedAudio.state === "suspended") void sharedAudio.resume();
    const now = sharedAudio.currentTime;
    const notes: Record<SoundKind, [number, number, OscillatorType, number][]> = {
      copy: [[659.25, 0.06, "square", 0], [987.77, 0.09, "square", 0.06]],
      otp: [[783.99, 0.06, "square", 0], [1046.5, 0.06, "square", 0.06], [1318.5, 0.11, "triangle", 0.12]],
      powerup: [[440, 0.05, "triangle", 0], [587.33, 0.05, "triangle", 0.05], [880, 0.09, "square", 0.1]],
      delete: [[310, 0.06, "sawtooth", 0], [190, 0.09, "sawtooth", 0.06]],
      click: [[520, 0.04, "square", 0]],
      levelup: [[523.25, 0.06, "square", 0], [659.25, 0.06, "square", 0.06], [783.99, 0.06, "square", 0.12], [1046.5, 0.14, "square", 0.18]],
    };
    for (const [freq, dur, type, offset] of notes[kind]) {
      const osc = sharedAudio.createOscillator();
      const gain = sharedAudio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.055, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(gain);
      gain.connect(sharedAudio.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.01);
    }
  } catch { /* Audio remains optional when browser blocks or lacks Web Audio. */ }
}

function readSetting(key: string) {
  try { return localStorage.getItem(STORAGE + key); } catch { return null; }
}

function saveSetting(key: string, value: string) {
  try { localStorage.setItem(STORAGE + key, value); } catch { /* Preferences remain usable when browser storage is blocked. */ }
}

function readInitialExpiry(email: string): { expiresAt: number; totalMs: number } {
  const now = Date.now();
  const raw = readSetting("expiry");
  if (raw) {
    const [savedEmail, value, savedCap] = raw.split("|");
    const parsed = Number(value);
    const cap = Number(savedCap);
    if (savedEmail === email && Number.isFinite(parsed) && parsed > now && parsed <= now + MAX_EXTENDED_TTL) {
      return { expiresAt: parsed, totalMs: Number.isFinite(cap) && cap >= EMAIL_TTL ? cap : Math.max(EMAIL_TTL, parsed - now) };
    }
  }
  return { expiresAt: now + EMAIL_TTL, totalMs: EMAIL_TTL };
}

function readInitialXp(): number {
  const parsed = Number(readSetting("xp"));
  return Number.isFinite(parsed) && parsed >= 0 && parsed < 1_000_000 ? Math.floor(parsed) : 0;
}

function TimerBar({
  remainingMs, maxSpan, label, expiredLabel, extendLabel, onExtend, disabled,
}: {
  remainingMs: number; maxSpan: number; label: string; expiredLabel: string; extendLabel: string;
  onExtend: () => void; disabled: boolean;
}) {
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const isExpired = totalSeconds === 0;
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  const percent = Math.max(0, Math.min(100, (remainingMs / maxSpan) * 100));
  const state = isExpired ? "expired" : totalSeconds <= 120 ? "warning" : "active";
  return (
    <div className="energy-timer" data-state={state}>
      <div className="energy-timer-top">
        <div className="energy-timer-left">
          <span className="energy-label"><Clock3 size={15} />{isExpired ? expiredLabel : label}</span>
          <strong className="energy-clock" role="timer" aria-live="off">{minutes}:{seconds}</strong>
        </div>
        <button type="button" className="arcade-btn arcade-btn-amber energy-extend" onClick={onExtend} disabled={disabled}>
          <Plus size={15} /><span>{extendLabel}</span>
        </button>
      </div>
      <div className="energy-bar-shell" aria-hidden="true">
        <div className="energy-bar-fill" data-state={state} style={{ width: `${percent}%` }} />
        <div className="energy-bar-segments" />
      </div>
    </div>
  );
}

function ConsoleTimer({
  expiresAt, totalMs, label, expiredLabel, extendLabel, onExtend, onExpiredChange, disabled,
}: {
  expiresAt: number; totalMs: number; label: string; expiredLabel: string; extendLabel: string;
  onExtend: () => void; onExpiredChange: (expired: boolean) => void; disabled: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const maxSpan = Math.max(EMAIL_TTL, totalMs);
  const remainingMs = Math.min(maxSpan, Math.max(0, expiresAt - now));
  const isExpired = Math.ceil(remainingMs / 1000) === 0;
  useEffect(() => {
    onExpiredChange(isExpired);
  }, [isExpired, onExpiredChange]);
  return (
    <TimerBar
      remainingMs={remainingMs}
      maxSpan={maxSpan}
      label={label}
      expiredLabel={expiredLabel}
      extendLabel={extendLabel}
      onExtend={onExtend}
      disabled={disabled}
    />
  );
}

interface WorkspaceShellProps {
  interactive: boolean;
  language: Language;
  theme: Theme;
  soundOn: boolean;
  xp: number;
  xpPop: { id: number; text: string; levelUp: boolean } | null;
  username: string;
  email: string | null;
  expired: boolean;
  copied: string;
  generating: boolean;
  deleting: boolean;
  busy: boolean;
  error: "error" | "copyError" | null;
  notice: boolean;
  ready: boolean | null;
  emails: EmailMessage[];
  selected: EmailMessage | undefined;
  seenIds: Record<string, true>;
  inboxNow: number;
  timer: { expiresAt: number; totalMs: number };
  modal: "delete" | null;
  onToggleSound: () => void;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onCopy: (value: string, kind: "address" | "otp") => void;
  onUsernameChange: (value: string) => void;
  onRandom: () => void;
  onExtend: () => void;
  onRequestDelete: () => void;
  onRefresh: () => void;
  onOpenMessage: (id: string) => void;
  onSeenOtp: (id: string) => void;
  onExpiredChange: (expired: boolean) => void;
  onCloseModal: () => void;
  onConfirmDelete: () => void;
}

const noop = () => {};

function WorkspaceShell(props: WorkspaceShellProps) {
  const {
    interactive, language, theme, soundOn, xp, xpPop, username, email, expired, copied,
    generating, deleting, busy, error, notice, ready, emails, selected, seenIds, inboxNow,
    timer, modal, onToggleSound, onToggleTheme, onToggleLanguage, onCopy, onUsernameChange,
    onRandom, onExtend, onRequestDelete, onRefresh, onOpenMessage, onSeenOtp,
    onExpiredChange, onCloseModal, onConfirmDelete,
  } = props;
  const t = translations[language];
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const xpInLevel = xp % XP_PER_LEVEL;

  return (
    <div className="app-shell" lang={language} data-theme={theme}>
      <header className="site-header hud-header">
        <div className="header-inner hud-inner">
          <Link className="brand" href="/">
            <span className="brand-mark"><Gamepad2 size={24} /></span>
            <span>
              <span className="brand-title"><strong>Temp<span>Mailbox</span></strong><span className="otp-ready"><Zap size={11} />10M ARCADE</span></span>
              <small>{t.tagline}</small>
            </span>
          </Link>

          <div className="hud-stats" aria-label="Player HUD">
            <div className="hud-level-badge"><Trophy size={14} /><span>{t.level} {level}</span></div>
            <div className="hud-xp-block">
              <div className="hud-xp-row">
                <span className="hud-xp-points">{xp} {t.xpLabel}</span>
                <span className="hud-xp-next">{xpInLevel}/{XP_PER_LEVEL}</span>
              </div>
              <div className="hud-xp-track" aria-hidden="true"><div className="hud-xp-fill" style={{ width: `${xpInLevel}%` }} /></div>
            </div>
            {xpPop && <span key={xpPop.id} className={`hud-xp-toast${xpPop.levelUp ? " is-levelup" : ""}`} role="status">{xpPop.text}</span>}
          </div>

          <div className="header-actions hud-controls">
            <button type="button" className={`hud-toggle${soundOn ? " is-active" : ""}`} onClick={onToggleSound} aria-pressed={soundOn} aria-label={soundOn ? t.soundOn : t.soundOff} title={soundOn ? t.soundOn : t.soundOff}>
              {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
              <span className="hud-toggle-label">{soundOn ? t.soundOn : t.soundOff}</span>
            </button>
            <button type="button" className="hud-toggle" onClick={onToggleTheme} aria-label={t.theme} title={t.theme}>
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              <span className="hud-toggle-label">{theme === "dark" ? t.themeLight : t.themeDark}</span>
            </button>
            <button type="button" className="language-button hud-toggle" onClick={onToggleLanguage}>
              <Languages size={16} /><span>{t.language}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="main-container">
        <section className="hero">
          <div className="eyebrow"><Sparkles size={14} />{t.badge}</div>
          <h1>{t.heading} <span className="hero-accent">{t.headingAccent}</span></h1>
          <p>{t.intro}</p>
        </section>

        <section className={`generator-card console-card${expired ? " is-expired" : ""}`} aria-labelledby="generator-title">
          <div className="console-head">
            <h2 id="generator-title"><Mail size={19} />{t.generator}</h2>
            <span className={`console-led${expired ? " is-expired" : ""}`}><span className="status-dot pulse" />{expired ? t.crtExpired : t.crtOnline}</span>
          </div>

          <div className={`crt-screen${expired ? " is-expired" : ""}`} onClick={() => { if (email) onCopy(email, "address"); }} role="button" tabIndex={0} onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && email) { e.preventDefault(); onCopy(email, "address"); } }}>
            <div className="crt-topbar">
              <span>{t.crtChannel}</span>
              <span>{copied === email ? `${t.copied} +50 XP` : "@tumnob.site"}</span>
            </div>
            <div className="crt-address-line">
              <span className="sr-only">{t.copy}: </span>
              <span className="crt-prompt" aria-hidden="true">&gt;</span>
              <span className="crt-address">{email ?? t.invalid}</span>
              <span className="crt-cursor" aria-hidden="true">_</span>
            </div>
          </div>

          {expired && (
            <div className="expired-alert" role="alert">
              <AlertTriangle size={17} />
              <span>{t.expiredNotice}</span>
            </div>
          )}

          <div className="console-input-row">
            <div className="address-input">
              <label className="custom-name-tag" htmlFor="username">{t.customNameHint}</label>
              <input id="username" value={username} disabled={!interactive || generating} onChange={(event) => onUsernameChange(event.target.value.toLowerCase())} maxLength={64} spellCheck={false} autoCapitalize="none" autoComplete="off" aria-label={t.customNameHint} aria-invalid={!email} aria-describedby={!email ? "address-error" : undefined} />
              <div className="domain-input domain-locked" aria-label={t.domain}><span className="at-sign">@</span><span className="domain-name">{DOMAIN}</span></div>
            </div>
          </div>
          {!email && <p id="address-error" className="field-error">{t.invalid}</p>}

          <div className="console-actions">
            <button type="button" className={`arcade-btn arcade-btn-primary copy-email${copied === email ? " is-copied" : ""}`} onClick={() => email && onCopy(email, "address")} disabled={!interactive || !email}>
              {copied === email ? <Check size={19} /> : <Copy size={19} />}
              <span>{copied === email ? t.copied : t.copy}</span>
              <span className="btn-xp">+50 XP</span>
            </button>
            <button type="button" className="arcade-btn arcade-btn-cyan" disabled={!interactive || generating} aria-busy={generating} onClick={onRandom}>
              {generating ? <LoaderCircle size={18} className="spin" /> : <Shuffle size={18} />}
              <span>{t.random}</span>
              <span className="btn-xp">+25 XP</span>
            </button>
            <button type="button" className="arcade-btn arcade-btn-amber" disabled={!interactive || generating} onClick={onExtend}>
              <Plus size={18} />
              <span>{t.extendTen}</span>
            </button>
            <button type="button" className="arcade-btn arcade-btn-red" disabled={!interactive || !email || deleting} onClick={onRequestDelete}>
              <Trash2 size={18} />
              <span>{t.delete}</span>
            </button>
          </div>

          {interactive ? (
            <ConsoleTimer
              expiresAt={timer.expiresAt}
              totalMs={timer.totalMs}
              label={t.countdownLabel}
              expiredLabel={t.countdownExpired}
              extendLabel={t.extendTen}
              onExtend={onExtend}
              onExpiredChange={onExpiredChange}
              disabled={generating}
            />
          ) : (
            <TimerBar
              remainingMs={EMAIL_TTL}
              maxSpan={EMAIL_TTL}
              label={t.countdownLabel}
              expiredLabel={t.countdownExpired}
              extendLabel={t.extendTen}
              onExtend={noop}
              disabled
            />
          )}
          <p className="sr-only">{t.tip}</p>
        </section>

        <div className="feedback" aria-live="polite">{error ? <p className="error-notice" role="alert">{t[error]}</p> : notice ? <p className="success-notice">{t.cleared}</p> : null}</div>
        {ready === false && <p className="setup-notice">{t.setup}</p>}

        <div className="mail-workspace">
          <section className={`inbox-card loot-card${expired ? " is-expired" : ""}`} aria-labelledby="inbox-title">
            <div className="inbox-heading">
              <h2 id="inbox-title"><Inbox size={20} />{t.inbox}<span className="count-badge">{emails.length}</span></h2>
              <div className="inbox-head-right">
                <span className={`inbox-live${expired ? " is-expired" : ""}`}><span className="status-dot pulse" />{expired ? t.crtExpired : "LIVE"}</span>
                <button type="button" className="arcade-btn arcade-btn-mini" disabled={!interactive || !email || deleting} onClick={onRefresh} aria-label={t.refresh}>
                  <RefreshCw size={15} className={busy ? "spin" : ""} /><span>{t.refresh}</span>
                </button>
              </div>
            </div>
            <div className="live-strip">
              <span><span className="status-dot pulse" />{expired ? t.countdownExpired : t.waiting}</span>
              <span>{t.interval}</span>
            </div>
            {emails.length ? (
              <div className="email-list" aria-busy={busy}>{emails.map((message) => {
                const isNew = !seenIds[message.id];
                return (
                  <article key={message.id} className={`email-row${selected?.id === message.id ? " selected" : ""}`}>
                    <button type="button" className="message-open" onClick={() => onOpenMessage(message.id)} aria-pressed={selected?.id === message.id} aria-label={`${t.open}: ${message.subject || t.noSubject}`}>
                      <span className="sender-avatar">{message.sender.charAt(0).toUpperCase()}</span>
                      <span className="message-summary">
                        <span className="sender-line">
                          <strong>{message.sender}</strong>
                          {isNew && <span className="new-loot-badge">{t.newBadge}</span>}
                        </span>
                        <span className="relative-time"><Clock3 size={13} />{inboxNow - message.timestamp < 60_000 ? t.justNow : `${Math.floor((inboxNow - message.timestamp) / 60_000)} ${t.minutesAgo}`}</span>
                        <span className="message-subject">{message.subject || t.noSubject}</span>
                      </span>
                    </button>
                    {message.otp_code && (
                      <button type="button" className="otp-button row-otp" aria-label={`${t.otp}: ${message.otp_code}`} onClick={() => { onSeenOtp(message.id); onCopy(message.otp_code!, "otp"); }}>
                        <KeyRound size={15} /><strong>{message.otp_code}</strong>
                        <span>{copied === message.otp_code ? t.copied : `${t.otp} (+30 XP)`}</span>
                        {copied === message.otp_code ? <Check size={15} /> : <Copy size={15} />}
                      </button>
                    )}
                  </article>
                );
              })}</div>
            ) : (
              <div className="empty-inbox">
                <div className="empty-illustration"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><span className="float-star star-one">✦</span><span className="float-star star-two">✧</span><Inbox size={46} strokeWidth={1.5} /><span className="empty-notification"><Zap size={13} /></span></div>
                <h3>{expired ? t.countdownExpired : t.empty}</h3>
                <p>{expired ? t.expiredNotice : t.emptyHint}</p>
              </div>
            )}
            <div className="inbox-footer">
              <span className="inbox-footer-expiry"><Clock3 size={14} />{t.expires}</span>
            </div>
          </section>

          <div className="reader-column">
            <section className="reader-card" aria-label={t.messagePreview}>
              {selected ? <EmailReader email={selected} language={language} onCopy={(value) => onCopy(value, "otp")} copied={copied} /> : (
                <div className="reader-placeholder">
                  <span><KeyRound size={34} /></span>
                  <h2>{t.messagePreview}</h2>
                  <p>{t.previewHint}</p>
                </div>
              )}
            </section>
          </div>
        </div>

        <AdSlot id="primary-leaderboard" width={728} height={90} label={t.ad} />

        <div className="public-warning-box" role="note">
          <ShieldAlert size={20} />
          <p>{t.public}</p>
        </div>

        <section className="arcade-section" aria-labelledby="powerups-title">
          <div className="arcade-section-head">
            <h2 id="powerups-title"><Zap size={20} />{t.powerUpsTitle}</h2>
            <p>{t.powerUpsSub}</p>
          </div>
          <div className="powerups-grid">
            {t.powerUps.map((item) => {
              const Icon = item.id === "copy" ? Copy : item.id === "random" ? Shuffle : item.id === "extend" ? Plus : RefreshCw;
              const onClick = item.id === "copy"
                ? () => { if (email) onCopy(email, "address"); }
                : item.id === "random"
                  ? onRandom
                  : item.id === "extend"
                    ? onExtend
                    : onRefresh;
              const isDisabled = !interactive || (item.id === "random" || item.id === "extend" ? generating : !email);
              return (
                <button type="button" key={item.id} className={`powerup-card powerup-${item.id}`} onClick={onClick} disabled={isDisabled}>
                  <div className="powerup-top">
                    <span className="powerup-icon"><Icon size={20} /></span>
                    <span className="powerup-badge">{item.badge}</span>
                  </div>
                  <strong>{item.title}</strong>
                  <span>{item.desc}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="arcade-section" aria-labelledby="howto-title">
          <div className="arcade-section-head">
            <h2 id="howto-title"><Gamepad2 size={20} />{t.howToPlayTitle}</h2>
            <p>{t.howToPlaySub}</p>
          </div>
          <div className="howto-grid">
            {t.howToPlay.map((item) => (
              <article key={item.step} className="howto-card">
                <span className="howto-step">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="arcade-section" aria-labelledby="quest-log-title">
          <div className="arcade-section-head">
            <h2 id="quest-log-title"><ScrollText size={20} />{t.questLogTitle}</h2>
            <p>{t.questLogSub}</p>
          </div>
          <div className="quest-log-list">
            {t.questFaqs.map((item) => (
              <details key={item.q} className="quest-item">
                <summary><span>{item.q}</span><ChevronDown size={18} className="quest-chevron" /></summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      {modal && (
        <Modal title={t.delete} closeLabel={t.close} onClose={onCloseModal}>
          <p>{t.confirmDelete}</p>
          <div className="modal-actions">
            <button type="button" className="arcade-btn arcade-btn-neutral" disabled={deleting} onClick={onCloseModal}>{t.cancel}</button>
            <button type="button" className="arcade-btn arcade-btn-red" disabled={deleting} onClick={onConfirmDelete}>{deleting && <LoaderCircle size={15} className="spin" />}{t.confirm}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Workspace() {
  const [initialEmail] = useState(() => {
    const saved = normalizeEmail(readSetting("email"));
    return saved && !/^hello\.[a-f0-9]+@/.test(saved) ? saved : `${fallbackUsername()}@${DOMAIN}`;
  });
  const [initialTimer] = useState(() => readInitialExpiry(initialEmail));
  const [username, setUsername] = useState(() => initialEmail.split("@")[0]);
  const [timer, setTimer] = useState(initialTimer);
  const [expired, setExpired] = useState(false);
  const [language, setLanguage] = useState<Language>(() => readSetting("language") === "en" ? "en" : "km");
  const [theme, setTheme] = useState<Theme>(() => readSetting("theme") === "dark" ? "dark" : "light");
  const [soundOn, setSoundOn] = useState<boolean>(() => readSetting("sound") !== "off");
  const [xp, setXp] = useState<number>(() => readInitialXp());
  const [xpPop, setXpPop] = useState<{ id: number; text: string; levelUp: boolean } | null>(null);
  const [inbox, setInbox] = useState<{ address: string; emails: EmailMessage[]; ready: boolean | null; now: number }>({ address: "", emails: [], ready: null, now: 0 });
  const [selectedId, setSelectedId] = useState("");
  const [seenIds, setSeenIds] = useState<Record<string, true>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"error" | "copyError" | null>(null);
  const [copied, setCopied] = useState("");
  const [notice, setNotice] = useState(false);
  const [modal, setModal] = useState<"delete" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const generationLocked = useRef(false);
  const request = useRef<AbortController | null>(null);
  const foregroundRequest = useRef(false);
  const locked = useRef(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const xpPopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t = translations[language];
  const email = normalizeEmail(`${username}@${DOMAIN}`);
  const emails = inbox.address === email ? inbox.emails.filter((item) => item.timestamp > inbox.now - EMAIL_TTL) : [];
  const selected = emails.find((item) => item.id === selectedId) ?? emails[0];
  const ready = inbox.address === email ? inbox.ready : null;

  useEffect(() => { saveSetting("language", language); }, [language]);
  useEffect(() => { saveSetting("sound", soundOn ? "on" : "off"); }, [soundOn]);
  useEffect(() => { saveSetting("xp", String(xp)); }, [xp]);
  useEffect(() => {
    saveSetting("theme", theme);
    if (typeof document !== "undefined") document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    if (email) {
      saveSetting("email", email);
      saveSetting("expiry", `${email}|${timer.expiresAt}|${timer.totalMs}`);
    }
  }, [email, timer]);

  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
    if (xpPopTimer.current) clearTimeout(xpPopTimer.current);
  }, []);

  const awardXp = useCallback((points: number, sound: SoundKind) => {
    let leveledUp = false;
    setXp((prev) => {
      const next = prev + points;
      leveledUp = Math.floor(next / XP_PER_LEVEL) > Math.floor(prev / XP_PER_LEVEL);
      return next;
    });
    playBlip(leveledUp ? "levelup" : sound, soundOn);
    setXpPop({ id: Date.now(), text: leveledUp ? `+${points} XP · ${t.levelUp}` : `+${points} XP`, levelUp: leveledUp });
    if (xpPopTimer.current) clearTimeout(xpPopTimer.current);
    xpPopTimer.current = setTimeout(() => setXpPop(null), 1800);
  }, [soundOn, t.levelUp]);

  const extendTenMinutes = useCallback(() => {
    playBlip("powerup", soundOn);
    setTimer((prev) => {
      const now = Date.now();
      const base = Math.max(prev.expiresAt, now);
      const nextExpires = Math.min(now + MAX_EXTENDED_TTL, base + EMAIL_TTL);
      const nextTotal = Math.max(EMAIL_TTL, nextExpires - now);
      return { expiresAt: nextExpires, totalMs: nextTotal };
    });
    setNotice(false);
  }, [soundOn]);

  const refresh = useCallback(async (address: string, background = false) => {
    if (locked.current || (background && foregroundRequest.current)) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    foregroundRequest.current = !background;
    if (!background) {
      playBlip("click", soundOn);
      setBusy(true);
      setError(null);
    }
    try {
      const response = await fetch(`${API}?email=${encodeURIComponent(address)}`, {
        cache: "no-store", signal: controller.signal,
      });
      if (!response.ok) throw new Error("Inbox request failed");
      const data = await response.json() as { emails: EmailMessage[]; deliveryReady: boolean };
      if (controller.signal.aborted) return;
      const now = Date.now();
      setInbox({ address, ready: data.deliveryReady, now, emails: data.emails });
    } catch {
      if (!background && !controller.signal.aborted) setError("error");
    } finally {
      if (request.current === controller) {
        foregroundRequest.current = false;
        if (!background) setBusy(false);
      }
    }
  }, [soundOn]);

  useEffect(() => {
    if (!email) return;
    let disposed = false;
    let pollTimer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (disposed) return;
      if (!document.hidden && !locked.current) await refresh(email!, true);
      if (!disposed) pollTimer = setTimeout(poll, 4000);
    }
    pollTimer = setTimeout(poll, 250);
    const onVisibility = () => { if (!document.hidden && !locked.current) void refresh(email!, true); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { disposed = true; clearTimeout(pollTimer); request.current?.abort(); document.removeEventListener("visibilitychange", onVisibility); };
  }, [email, refresh]);

  async function copy(value: string, kind: "address" | "otp") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      awardXp(kind === "address" ? 50 : 30, kind === "address" ? "copy" : "otp");
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(""), 2200);
    } catch { setError("copyError"); }
  }

  async function deleteInbox() {
    if (!email || locked.current) return;
    locked.current = true;
    setDeleting(true);
    request.current?.abort();
    try {
      const response = await fetch(`${API}?email=${encodeURIComponent(email)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Delete failed");
      playBlip("delete", soundOn);
      setInbox({ address: email, emails: [], ready, now: Date.now() });
      setTimer({ expiresAt: Date.now() + EMAIL_TTL, totalMs: EMAIL_TTL });
      setSelectedId("");
      setSeenIds({});
      setNotice(true);
      setError(null);
      setModal(null);
    } catch { setError("error"); }
    finally { locked.current = false; setDeleting(false); setBusy(false); }
  }

  async function freshEmail() {
    if (generationLocked.current) return;
    generationLocked.current = true;
    setGenerating(true);
    try {
      const [name] = await Promise.all([fetchRealisticUsername(), new Promise<void>((resolve) => setTimeout(resolve, 2000))]);
      setUsername(name);
      setTimer({ expiresAt: Date.now() + EMAIL_TTL, totalMs: EMAIL_TTL });
      setSelectedId("");
      setSeenIds({});
      setNotice(false);
      setError(null);
      awardXp(25, "powerup");
    } finally {
      generationLocked.current = false;
      setGenerating(false);
    }
  }

  function openMessage(id: string) {
    playBlip("click", soundOn);
    setSelectedId(id);
    setSeenIds((prev) => prev[id] ? prev : { ...prev, [id]: true });
  }

  return (
    <WorkspaceShell
      interactive
      language={language}
      theme={theme}
      soundOn={soundOn}
      xp={xp}
      xpPop={xpPop}
      username={username}
      email={email}
      expired={expired}
      copied={copied}
      generating={generating}
      deleting={deleting}
      busy={busy}
      error={error}
      notice={notice}
      ready={ready}
      emails={emails}
      selected={selected}
      seenIds={seenIds}
      inboxNow={inbox.now}
      timer={timer}
      modal={modal}
      onToggleSound={() => { const next = !soundOn; setSoundOn(next); if (next) playBlip("click", true); }}
      onToggleTheme={() => { playBlip("click", soundOn); setTheme(theme === "dark" ? "light" : "dark"); }}
      onToggleLanguage={() => { playBlip("click", soundOn); setLanguage(language === "km" ? "en" : "km"); }}
      onCopy={(value, kind) => void copy(value, kind)}
      onUsernameChange={(value) => { setUsername(value); setTimer({ expiresAt: Date.now() + EMAIL_TTL, totalMs: EMAIL_TTL }); setNotice(false); }}
      onRandom={() => void freshEmail()}
      onExtend={extendTenMinutes}
      onRequestDelete={() => { playBlip("click", soundOn); setModal("delete"); }}
      onRefresh={() => { if (email) void refresh(email); }}
      onOpenMessage={openMessage}
      onSeenOtp={(id) => setSeenIds((prev) => prev[id] ? prev : { ...prev, [id]: true })}
      onExpiredChange={setExpired}
      onCloseModal={() => { if (!deleting) setModal(null); }}
      onConfirmDelete={() => void deleteInbox()}
    />
  );
}

export default function TempMail() {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  if (hydrated) return <Workspace />;
  return (
    <WorkspaceShell
      interactive={false}
      language="km"
      theme="light"
      soundOn
      xp={0}
      xpPop={null}
      username={SSR_USERNAME}
      email={`${SSR_USERNAME}@${DOMAIN}`}
      expired={false}
      copied=""
      generating={false}
      deleting={false}
      busy={false}
      error={null}
      notice={false}
      ready={null}
      emails={[]}
      selected={undefined}
      seenIds={{}}
      inboxNow={0}
      timer={{ expiresAt: 0, totalMs: EMAIL_TTL }}
      modal={null}
      onToggleSound={noop}
      onToggleTheme={noop}
      onToggleLanguage={noop}
      onCopy={noop}
      onUsernameChange={noop}
      onRandom={noop}
      onExtend={noop}
      onRequestDelete={noop}
      onRefresh={noop}
      onOpenMessage={noop}
      onSeenOtp={noop}
      onExpiredChange={noop}
      onCloseModal={noop}
      onConfirmDelete={noop}
    />
  );
}
