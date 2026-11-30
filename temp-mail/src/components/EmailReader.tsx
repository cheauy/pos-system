"use client";

import DOMPurify from "isomorphic-dompurify";
import { Check, Copy, KeyRound, ShieldCheck } from "lucide-react";
import type { EmailMessage } from "../lib/config.ts";
import { translations, type Language } from "../lib/i18n.ts";

export default function EmailReader({ email, language, onCopy, copied }: {
  email: EmailMessage; language: Language;
  onCopy: (value: string) => void; copied: string;
}) {
  const t = translations[language];
  const html = DOMPurify.sanitize(email.html, {
    ALLOWED_TAGS: ["p", "br", "div", "span", "h1", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "ul", "ol", "li", "table", "thead", "tbody", "tr", "td", "th", "blockquote", "pre", "code", "hr"],
    ALLOWED_ATTR: [],
  });
  return (
    <section className="reader">
      <div className="reader-topline"><ShieldCheck size={15} /><span>{t.messagePreview}</span></div>
      <h2>{email.subject || t.noSubject}</h2>
      <dl className="message-meta">
        <div><dt>{t.from}</dt><dd>{email.sender}</dd></div>
        <div><dt>{t.to}</dt><dd>{email.recipient}</dd></div>
        <div><dt>{t.received}</dt><dd>{new Date(email.timestamp).toLocaleString(language === "km" ? "km-KH" : "en-US")}</dd></div>
      </dl>
      {email.otp_code && (
        <div className="otp-hero-box">
          <div className="otp-hero-badge"><KeyRound size={16} /><span>{t.otpReady}</span><span className="xp-chip">+30 XP</span></div>
          <strong className="otp-hero-code" data-testid="otp-hero-code">{email.otp_code}</strong>
          <button type="button" className={`arcade-btn arcade-btn-green otp-hero-copy${copied === email.otp_code ? " is-copied" : ""}`} onClick={() => onCopy(email.otp_code!)}>
            {copied === email.otp_code ? <Check size={18} /> : <Copy size={18} />}
            <span>{copied === email.otp_code ? t.copied : t.otp}</span>
          </button>
        </div>
      )}
      {html ? <div className="email-content" dangerouslySetInnerHTML={{ __html: html }} /> : <div className="email-content plain-text">{email.text}</div>}
    </section>
  );
}
