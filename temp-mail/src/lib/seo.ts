import type { Metadata } from "next";
import { SITE_URL } from "./config.ts";
import { HOME_FAQS } from "./site-content.ts";

export const SEO_TITLE = "Temp Mailbox | Free 10 Minute Temp Mail & Receive OTP Online";
export const DESCRIPTION_EN = "Free 10 minute temp mail in Cambodia to receive OTP online. A disposable email on tumnob.site with public inboxes and 10-minute message expiry.";
export const DESCRIPTION_KM = "បង្កើតអ៊ីមែលបណ្តោះអាសន្នដោយឥតគិតថ្លៃ និងអ៊ីមែលទទួលកូដ OTP។ ប្រអប់សារសាធារណៈ ផុតកំណត់ក្រោយ ១០ នាទី។";

export function pageMetadata(title: string, description: string, path: string): Metadata {
  const url = new URL(path, SITE_URL).href;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", siteName: "Temp Mailbox", locale: "en_US", alternateLocale: ["km_KH"],
      images: [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630, alt: "Temp Mailbox — free temporary email and OTP inbox" }] },
    twitter: { card: "summary_large_image", title, description, images: [`${SITE_URL}/opengraph-image`] },
  };
}

export const webApplicationSchema = {
  "@context": "https://schema.org", "@type": "WebApplication", "@id": `${SITE_URL}/#application`,
  name: "Temp Mailbox", url: `${SITE_URL}/`, description: DESCRIPTION_EN,
  applicationCategory: "UtilitiesApplication", operatingSystem: "Any", inLanguage: ["en", "km"],
  browserRequirements: "Requires JavaScript for the live inbox. Educational content is available without JavaScript.",
  isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  screenshot: `${SITE_URL}/opengraph-image`,
  softwareHelp: `${SITE_URL}/guides/disposable-email-testing`,
  publisher: { "@type": "Organization", name: "Temp Mailbox", url: `${SITE_URL}/` },
  featureList: ["Disposable email", "Receive OTP online", "Automated QA testing", "10-minute message expiry", "Khmer and English interface"],
};

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: new URL(item.path, SITE_URL).href,
    })),
  };
}

export function articleSchema({
  title,
  description,
  path,
  datePublished = "2026-11-30",
  dateModified = "2026-11-30",
}: {
  title: string;
  description: string;
  path: string;
  datePublished?: string;
  dateModified?: string;
}) {
  const url = new URL(path, SITE_URL).href;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    image: `${SITE_URL}/opengraph-image`,
    inLanguage: "en",
    datePublished,
    dateModified,
    author: { "@type": "Organization", name: "Temp Mailbox", url: `${SITE_URL}/` },
    publisher: { "@type": "Organization", name: "Temp Mailbox", url: `${SITE_URL}/` },
  };
}

export const webSiteSchema = {
  "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE_URL}/#website`,
  name: "Temp Mailbox", alternateName: ["TempMailbox", new URL(SITE_URL).hostname],
  url: `${SITE_URL}/`, inLanguage: ["en", "km"],
};

export const faqPageSchema = {
  "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "en",
  mainEntity: HOME_FAQS.map(faq => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })),
};
