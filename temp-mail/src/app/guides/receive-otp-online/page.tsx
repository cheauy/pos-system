import Link from "next/link";
import { GUIDE_PAGES, OTP_GUIDE_SECTIONS } from "../../../lib/site-content.ts";
import { articleSchema, breadcrumbSchema, pageMetadata } from "../../../lib/seo.ts";

const path = "/guides/receive-otp-online";
const title = "How to Receive OTP Codes Online with Temp Mail | Temp Mailbox";
const description =
  "Step-by-step guide to receiving 4 to 8 digit verification codes online on tumnob.site with four-second live polling and safe public-inbox rules.";

export const metadata = pageMetadata(title, description, path);

const schemas = [
  breadcrumbSchema([
    { name: "Temp Mailbox", path: "/" },
    { name: "Receive OTP Online Guide", path },
  ]),
  articleSchema({ title, description, path }),
];

export default function ReceiveOtpGuide() {
  return (
    <main className="editorial-container information-page" lang="en">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas).replace(/</g, "\\u003c") }} />
      <Link className="editorial-link" href="/">← Back to Temp Mailbox</Link>
      <header className="editorial-intro">
        <span className="eyebrow">OTP verification guide</span>
        <h1>How to receive OTP codes online safely with temp mail</h1>
        <p>Use an instant @tumnob.site inbox to collect 4–8 digit verification codes in real time without cluttering your personal mailbox.</p>
        <p className="updated-date">Updated November 30, 2026 · Temp Mailbox</p>
      </header>
      <article className="editorial-card">
        {OTP_GUIDE_SECTIONS.map((section) => (
          <section className="prose-section" key={section.title}>
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
        <nav className="policy-links" aria-label="Related temporary email guides">
          <Link href="/">Open free OTP inbox →</Link>
          {GUIDE_PAGES.filter((g) => g.slug !== "receive-otp-online").map((guide) => (
            <Link key={guide.slug} href={`/guides/${guide.slug}`}>{guide.label}</Link>
          ))}
        </nav>
      </article>
    </main>
  );
}
