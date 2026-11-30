import test from "node:test";
import assert from "node:assert/strict";
import { HOME_SECTIONS, HOME_FAQS, GUIDE_SECTIONS, GUIDE_PAGES, OTP_GUIDE_SECTIONS, TEN_MIN_GUIDE_SECTIONS, INFO_PAGES } from "../src/lib/site-content.ts";
import { DESCRIPTION_EN, DESCRIPTION_KM, articleSchema, faqPageSchema, pageMetadata, SEO_TITLE, webApplicationSchema, webSiteSchema } from "../src/lib/seo.ts";
import { HOME_FAQS_KM, HOME_SECTIONS_KM } from "../src/lib/site-content-km.ts";
import { translations } from "../src/lib/i18n.ts";
import { SITE_URL } from "../src/lib/config.ts";
import robots from "../src/app/robots.ts";
import sitemap from "../src/app/sitemap.ts";

test("public content is substantial, bilingual, and consistent with the public inbox's limits", () => {
  const words = sections => sections.flatMap(section => section.paragraphs).join(" ").split(/\s+/).length;
  assert.ok(words(HOME_SECTIONS) >= 600);
  assert.ok(words(GUIDE_SECTIONS) >= 600);
  assert.ok(words(OTP_GUIDE_SECTIONS) >= 600);
  assert.ok(words(TEN_MIN_GUIDE_SECTIONS) >= 600);
  assert.equal(HOME_FAQS.length, 6);
  assert.equal(new Set(HOME_FAQS.map(faq => faq.question)).size, 6);
  for (const page of INFO_PAGES) for (const language of ["en", "km"]) {
    assert.ok(translations[language][page.section]);
    assert.ok(translations[language][`${page.section}Text`].length > 0);
  }
  assert.match(translations.en.privacyText.join(" "), /temporary storage is necessary/);
  assert.match(translations.en.privacyText.join(" "), /Adsterra/);
  assert.match(HOME_SECTIONS.flatMap(section => section.paragraphs).join(" "), /These inboxes are public/);
  const khmerWords = [...new Intl.Segmenter("km", { granularity: "word" }).segment(HOME_SECTIONS_KM.flatMap(section => section.paragraphs).join(" "))].filter(segment => segment.isWordLike);
  assert.ok(khmerWords.length >= 500);
  assert.equal(HOME_FAQS_KM.length, HOME_FAQS.length);
  assert.deepEqual(faqPageSchema.mainEntity.map(entity => [entity.name, entity.acceptedAnswer.text]), HOME_FAQS.map(faq => [faq.question, faq.answer]));
});

test("canonical metadata and crawl files contain only public, canonical pages", () => {
  const metadata = pageMetadata(SEO_TITLE, `${DESCRIPTION_EN} ${DESCRIPTION_KM}`, "/");
  assert.equal(metadata.alternates.canonical, `${SITE_URL}/`);
  assert.equal(metadata.openGraph.url, `${SITE_URL}/`);
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.match(metadata.description, /បង្កើតអ៊ីមែលបណ្តោះអាសន្ន/);
  assert.equal(webApplicationSchema["@type"], "WebApplication");
  assert.equal(webApplicationSchema.offers.price, "0");
  assert.deepEqual(webApplicationSchema.inLanguage, ["en", "km"]);
  assert.equal(webSiteSchema.url, metadata.alternates.canonical);
  assert.equal(webSiteSchema.name, metadata.openGraph.siteName);
  assert.ok(webSiteSchema.alternateName.includes(new URL(SITE_URL).hostname));
  const entries = sitemap();
  const urls = entries.map(entry => entry.url);
  assert.equal(urls.length, 9);
  assert.equal(entries.find(entry => entry.url === `${SITE_URL}/`)?.priority, 1.0);
  for (const guide of GUIDE_PAGES) {
    const entry = entries.find(item => item.url === `${SITE_URL}/guides/${guide.slug}`);
    assert.ok(entry);
    assert.equal(entry.priority, 0.9);
  }
  assert.equal(new Set(urls).size, urls.length);
  for (const url of urls) {
    assert.equal(new URL(url).origin, SITE_URL);
    assert.equal(new URL(url).search, "");
    assert.ok(!url.includes("/api/") && !url.includes("/ads/"));
  }
  for (const page of INFO_PAGES) assert.ok(urls.includes(`${SITE_URL}/${page.slug}`));
  assert.equal(robots().rules.userAgent, "*");
  assert.equal(robots().rules.allow, "/");
  assert.equal(robots().sitemap, `${SITE_URL}/sitemap.xml`);
  assert.deepEqual(robots().rules.disallow, ["/api/", "/ads/"]);
});

test("duplicate vercel alias is noindexed while primary domain stays indexable and structured data is valid", async () => {
  const { default: nextConfig } = await import("../next.config.ts");
  const { breadcrumbSchema } = await import("../src/lib/seo.ts");
  const rules = await nextConfig.headers();
  const aliasRule = rules.find(
    (rule) => Array.isArray(rule.has) && rule.has.some((cond) => cond.type === "host" && cond.value === "temp-mailbox-two.vercel.app"),
  );
  assert.ok(aliasRule);
  assert.equal(aliasRule.headers.find((h) => h.key === "X-Robots-Tag")?.value, "noindex, nofollow");
  assert.equal(webApplicationSchema.softwareHelp, `${SITE_URL}/guides/disposable-email-testing`);
  const crumbs = breadcrumbSchema([
    { name: "Temp Mailbox", path: "/" },
    { name: "Guide", path: "/guides/disposable-email-testing" },
  ]);
  assert.equal(crumbs["@type"], "BreadcrumbList");
  assert.equal(crumbs.itemListElement.length, 2);
  assert.equal(crumbs.itemListElement[1].item, `${SITE_URL}/guides/disposable-email-testing`);
  const article = articleSchema({ title: "OTP Guide", description: "Desc", path: "/guides/receive-otp-online" });
  assert.equal(article["@type"], "Article");
  assert.equal(article.url, `${SITE_URL}/guides/receive-otp-online`);
});
