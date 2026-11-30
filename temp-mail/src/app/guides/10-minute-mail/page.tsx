import Link from "next/link";
import { GUIDE_PAGES, TEN_MIN_GUIDE_SECTIONS } from "../../../lib/site-content.ts";
import { articleSchema, breadcrumbSchema, pageMetadata } from "../../../lib/seo.ts";

const path = "/guides/10-minute-mail";
const title = "10 Minute Mail Guide: Expiry, Extensions & Privacy | Temp Mailbox";
const description =
  "Understand how 10 minute temporary email works: 10-minute message TTL, 20-message cap, energy timer extensions, and when to use permanent mail.";

export const metadata = pageMetadata(title, description, path);

const schemas = [
  breadcrumbSchema([
    { name: "Temp Mailbox", path: "/" },
    { name: "10 Minute Mail Guide", path },
  ]),
  articleSchema({ title, description, path }),
];

export default function TenMinuteMailGuide() {
  return (
    <main className="editorial-container information-page" lang="en">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas).replace(/</g, "\\u003c") }} />
      <Link className="editorial-link" href="/">← Back to Temp Mailbox</Link>
      <header className="editorial-intro">
        <span className="eyebrow">10 minute mail guide</span>
        <h1>How 10 minute mail works: expiry, extensions &amp; privacy limits</h1>
        <p>Learn how Temp Mailbox manages 10-minute message expiry, 20-message inbox limits, and safe disposable sign-ups on tumnob.site.</p>
        <p className="updated-date">Updated November 30, 2026 · Temp Mailbox</p>
      </header>
      <article className="editorial-card">
        {TEN_MIN_GUIDE_SECTIONS.map((section) => (
          <section className="prose-section" key={section.title}>
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
        <nav className="policy-links" aria-label="Related temporary email guides">
          <Link href="/">Get a 10-minute email now →</Link>
          {GUIDE_PAGES.filter((g) => g.slug !== "10-minute-mail").map((guide) => (
            <Link key={guide.slug} href={`/guides/${guide.slug}`}>{guide.label}</Link>
          ))}
        </nav>
      </article>
    </main>
  );
}
