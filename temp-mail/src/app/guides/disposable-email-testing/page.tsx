import Link from "next/link";
import { GUIDE_PAGES, GUIDE_SECTIONS } from "../../../lib/site-content.ts";
import { articleSchema, breadcrumbSchema, pageMetadata } from "../../../lib/seo.ts";

const path = "/guides/disposable-email-testing";
const title = "Disposable Email for Developer & QA Testing | Temp Mailbox";
const description = "A practical checklist for authorized disposable email testing: isolate fixtures, verify OTPs, diagnose delivery and protect customer data.";

export const metadata = pageMetadata(title, description, path);

const schemas = [
  breadcrumbSchema([
    { name: "Temp Mailbox", path: "/" },
    { name: "Developer & QA guide", path },
  ]),
  articleSchema({ title, description, path }),
];

export default function TestingGuide() {
  return <main className="editorial-container information-page" lang="en"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas).replace(/</g, "\\u003c") }} /><Link className="editorial-link" href="/">← Back to Temp Mailbox</Link>
    <header className="editorial-intro"><span className="eyebrow">Developer &amp; QA guide</span><h1>Test email verification without mixing up your fixtures</h1><p>A checklist for low-volume, authorized disposable email tests. Written for developers, QA engineers and product teams.</p><p className="updated-date">Updated November 30, 2026 · Temp Mailbox</p></header>
    <article className="editorial-card">{GUIDE_SECTIONS.map(section => <section className="prose-section" key={section.title}><h2>{section.title}</h2>{section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</section>)}<nav className="policy-links" aria-label="Related temporary email guides"><Link href="/">Generate a free @tumnob.site temporary email →</Link>{GUIDE_PAGES.filter(g => g.slug !== "disposable-email-testing").map(guide => <Link key={guide.slug} href={`/guides/${guide.slug}`}>{guide.label}</Link>)}</nav></article>
  </main>;
}
