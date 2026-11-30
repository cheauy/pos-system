import Link from "next/link";
import { GUIDE_PAGES, INFO_PAGES } from "../lib/site-content.ts";
import { translations } from "../lib/i18n.ts";

export default function SiteFooter() {
  return <footer className="site-footer editorial-footer" lang="en"><Link className="footer-brand" href="/">Temp Mailbox · A temporary inbox. A little more peace of mind.</Link>
    <nav aria-label="Site information">{INFO_PAGES.map(page => <Link href={`/${page.slug}`} key={page.slug}><span>{translations.en[page.section]}</span><span lang="km">{translations.km[page.section]}</span></Link>)}{GUIDE_PAGES.map(guide => <Link href={`/guides/${guide.slug}`} key={guide.slug}>{guide.label}</Link>)}<Link href="/tg" rel="nofollow"><span>Telegram Mini App</span><span lang="km">កម្មវិធី Telegram Mini App</span></Link></nav>
    <span className="footer-domain">temp-mailbox.app</span>
  </footer>;
}
