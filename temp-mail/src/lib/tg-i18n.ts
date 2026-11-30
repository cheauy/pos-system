import type { Language } from "./i18n.ts";
import type { RewardPlacementId } from "./monetag.ts";

export interface TgBoostCopy {
  id: RewardPlacementId;
  title: string;
  desc: string;
  rewardBadge: string;
  formatTag: string;
  cta: string;
}

export interface TgTranslation {
  miniAppBadge: string;
  tabInbox: string;
  tabBoosts: string;
  tabInfo: string;
  tapToCopy: string;
  customEdit: string;
  customDone: string;
  slotsTitle: string;
  slotLabel: string;
  unlockSlotShort: string;
  slotMaxReached: string;
  quickBoost: string;
  boostsHeading: string;
  boostsSub: string;
  vaultSlotsStat: string;
  boostsEarnedStat: string;
  sdkReady: string;
  sdkLoading: string;
  sdkMissing: string;
  sdkError: string;
  postbackVerified: string;
  clientMode: string;
  adLoading: string;
  adVerifying: string;
  adUnlocked: string;
  adNoFill: string;
  adNonValued: string;
  adNotConfigured: string;
  setupTitle: string;
  setupDesc: string;
  setupSteps: string[];
  copyPostbackUrl: string;
  copiedUrl: string;
  infoTitle: string;
  infoMonetagTitle: string;
  infoMonetagBody: string;
  openWebApp: string;
  openBotShare: string;
  telegramVerified: string;
  browserPreview: string;
  boosts: TgBoostCopy[];
}

export const tgTranslations: Record<Language, TgTranslation> = {
  en: {
    miniAppBadge: "TELEGRAM MINI APP",
    tabInbox: "Inbox",
    tabBoosts: "Boosts",
    tabInfo: "Info",
    tapToCopy: "Tap terminal to copy",
    customEdit: "Edit name",
    customDone: "Done",
    slotsTitle: "Inbox Vault",
    slotLabel: "Slot",
    unlockSlotShort: "+ Slot (Ad)",
    slotMaxReached: "All 5 slots unlocked",
    quickBoost: "+30m (Ad)",
    boostsHeading: "Arcade Boosts",
    boostsSub: "Watch an optional Monetag sponsored ad to unlock extra inbox slots, timer refills, and XP — keeping Temp Mailbox 100% free.",
    vaultSlotsStat: "Vault Slots",
    boostsEarnedStat: "Boosts",
    sdkReady: "Monetag Ready",
    sdkLoading: "Loading Monetag…",
    sdkMissing: "Monetag Zone Needed",
    sdkError: "Ad SDK Blocked",
    postbackVerified: "S2S Postback Active",
    clientMode: "Client Callback Mode",
    adLoading: "Opening sponsor ad…",
    adVerifying: "Verifying reward…",
    adUnlocked: "Boost unlocked!",
    adNoFill: "No sponsor ad available right now. Please try again in a moment.",
    adNonValued: "Ad closed before verification or not valued. No boost applied.",
    adNotConfigured: "Connect NEXT_PUBLIC_MONETAG_ZONE_ID in your environment to enable Monetag ads.",
    setupTitle: "Connect Monetag to Start Earning",
    setupDesc: "Set your Monetag Telegram Mini App Zone ID and optional S2S Postback secret in Vercel / .env.local:",
    setupSteps: [
      "Create a Telegram Mini App zone at monetag.com and copy your numeric Zone ID into NEXT_PUBLIC_MONETAG_ZONE_ID.",
      "Optional (recommended): Set MONETAG_POSTBACK_SECRET and paste the Postback URL below in your Monetag zone settings.",
      "Register https://temp-mailbox.app/tg in @BotFather (/newapp or Menu Button) and set TELEGRAM_BOT_TOKEN.",
    ],
    copyPostbackUrl: "Copy Postback URL",
    copiedUrl: "Copied URL!",
    infoTitle: "About Mini App",
    infoMonetagTitle: "Sponsor Ads & Privacy",
    infoMonetagBody: "This Telegram Mini App is funded by Monetag (optional Rewarded Interstitials, Rewarded Popups, and frequency-capped In-App Interstitials). Temp Mailbox never sends your email addresses, messages, or OTP codes to Monetag.",
    openWebApp: "Open temp-mailbox.app",
    openBotShare: "Share Mini App",
    telegramVerified: "Telegram Verified",
    browserPreview: "Web Preview",
    boosts: [
      {
        id: "super_timer_boost",
        title: "Super Timer Boost",
        desc: "Add +30 extra minutes to your active inbox countdown (up to 60 min) and claim +100 XP.",
        rewardBadge: "+30 MIN · +100 XP",
        formatTag: "Rewarded Interstitial",
        cta: "Watch Ad",
      },
      {
        id: "unlock_inbox_slot",
        title: "Unlock Extra Inbox Slot",
        desc: "Add +1 saved quick-switch @tumnob.site address in your Inbox Vault (up to 5 slots) + 120 XP.",
        rewardBadge: "+1 SLOT · +120 XP",
        formatTag: "Rewarded Interstitial",
        cta: "Unlock Slot",
      },
      {
        id: "instant_reroll",
        title: "Instant Lucky Reroll",
        desc: "Roll a fresh realistic temporary address immediately with zero cooldown + 10 min + 75 XP.",
        rewardBadge: "INSTANT · +75 XP",
        formatTag: "Rewarded Interstitial",
        cta: "Watch & Roll",
      },
      {
        id: "sponsor_popup_boost",
        title: "Sponsor Offer Boost",
        desc: "Open a quick Monetag sponsor offer in a new tab to claim +15 minutes and +60 XP.",
        rewardBadge: "+15 MIN · +60 XP",
        formatTag: "Rewarded Popup",
        cta: "Open Offer",
      },
    ],
  },
  km: {
    miniAppBadge: "TELEGRAM MINI APP",
    tabInbox: "ប្រអប់សារ",
    tabBoosts: "ជំនួយ",
    tabInfo: "ព័ត៌មាន",
    tapToCopy: "ប៉ះអេក្រង់ដើម្បីចម្លង",
    customEdit: "ប្ដូរឈ្មោះ",
    customDone: "រួចរាល់",
    slotsTitle: "ឃ្លាំងប្រអប់សារ",
    slotLabel: "ប្រអប់",
    unlockSlotShort: "+ ប្រអប់ (Ad)",
    slotMaxReached: "ដោះសោគ្រប់ ៥ ប្រអប់ហើយ",
    quickBoost: "+៣០នាទី (Ad)",
    boostsHeading: "ជំនួយ Arcade Boosts",
    boostsSub: "ទស្សនាពាណិជ្ជកម្ម Monetag តាមការជ្រើសរើស ដើម្បីដោះសោប្រអប់អ៊ីមែលបន្ថែម បង្កើនពេលវេលា និងទទួល XP — ជួយឱ្យ Temp Mailbox ឥតគិតថ្លៃ ១០០%។",
    vaultSlotsStat: "ប្រអប់សារ",
    boostsEarnedStat: "ជំនួយបានប្រើ",
    sdkReady: "Monetag រួចរាល់",
    sdkLoading: "កំពុងផ្ទុក Monetag…",
    sdkMissing: "ត្រូវការ Monetag Zone",
    sdkError: "SDK ត្រូវបានបិទ",
    postbackVerified: "ផ្ទៀងផ្ទាត់ S2S សកម្ម",
    clientMode: "ផ្ទៀងផ្ទាត់ក្នុងកម្មវិធី",
    adLoading: "កំពុងបើកពាណិជ្ជកម្ម…",
    adVerifying: "កំពុងផ្ទៀងផ្ទាត់រង្វាន់…",
    adUnlocked: "បានដោះសោជំនួយហើយ!",
    adNoFill: "មិនទាន់មានពាណិជ្ជកម្មនៅពេលនេះទេ។ សូមព្យាយាមម្ដងទៀតបន្តិចទៀត។",
    adNonValued: "ពាណិជ្ជកម្មមិនទាន់បានផ្ទៀងផ្ទាត់ពេញលេញទេ។ មិនទាន់ផ្ដល់ជំនួយឡើយ។",
    adNotConfigured: "សូមដាក់ NEXT_PUBLIC_MONETAG_ZONE_ID ដើម្បីបើកដំណើរការពាណិជ្ជកម្ម Monetag។",
    setupTitle: "ភ្ជាប់ Monetag ដើម្បីចាប់ផ្ដើមរកចំណូល",
    setupDesc: "ដាក់ Monetag Telegram Mini App Zone ID និង Postback secret ក្នុង Vercel / .env.local៖",
    setupSteps: [
      "បង្កើត Telegram Mini App zone នៅ monetag.com រួចដាក់លេខ Zone ID ទៅក្នុង NEXT_PUBLIC_MONETAG_ZONE_ID។",
      "បន្ថែម (ណែនាំ)៖ កំណត់ MONETAG_POSTBACK_SECRET រួចដាក់តំណ Postback URL ខាងក្រោមក្នុង Monetag។",
      "ចុះឈ្មោះ https://temp-mailbox.app/tg ក្នុង @BotFather (/newapp ឬ Menu Button) និងកំណត់ TELEGRAM_BOT_TOKEN។",
    ],
    copyPostbackUrl: "ចម្លង Postback URL",
    copiedUrl: "បានចម្លងតំណ!",
    infoTitle: "អំពី Mini App",
    infoMonetagTitle: "ពាណិជ្ជកម្ម និងឯកជនភាព",
    infoMonetagBody: "កម្មវិធី Telegram Mini App នេះទទួលការឧបត្ថម្ភពី Monetag (ពាណិជ្ជកម្មរង្វាន់តាមការជ្រើសរើស និងពាណិជ្ជកម្មក្នុងកម្មវិធីដែលមានកម្រិត)។ Temp Mailbox មិនដែលផ្ញើអាសយដ្ឋានអ៊ីមែល ខ្លឹមសារសារ ឬកូដ OTP ទៅ Monetag ឡើយ។",
    openWebApp: "បើកគេហទំព័រ temp-mailbox.app",
    openBotShare: "ចែករំលែក Mini App",
    telegramVerified: "Telegram ផ្ទៀងផ្ទាត់",
    browserPreview: "មើលលើគេហទំព័រ",
    boosts: [
      {
        id: "super_timer_boost",
        title: "បន្ថែមពេល Super Timer",
        desc: "បន្ថែម +៣០ នាទីលើប្រអប់សារសកម្ម (អតិបរមា ៦០ នាទី) និងទទួលបាន +100 XP។",
        rewardBadge: "+៣០ នាទី · +100 XP",
        formatTag: "Rewarded Interstitial",
        cta: "មើលពាណិជ្ជកម្ម",
      },
      {
        id: "unlock_inbox_slot",
        title: "ដោះសោប្រអប់អ៊ីមែលបន្ថែម",
        desc: "បន្ថែម +១ អាសយដ្ឋាន @tumnob.site ក្នុងឃ្លាំងប្រអប់សារ (អតិបរមា ៥ ប្រអប់) និង +120 XP។",
        rewardBadge: "+១ ប្រអប់ · +120 XP",
        formatTag: "Rewarded Interstitial",
        cta: "ដោះសោប្រអប់",
      },
      {
        id: "instant_reroll",
        title: "ប្ដូរអ៊ីមែលថ្មីភ្លាមៗ",
        desc: "បង្កើតអាសយដ្ឋានថ្មីភ្លាមដោយមិនរង់ចាំ + ១០ នាទី និង +75 XP។",
        rewardBadge: "ភ្លាមៗ · +75 XP",
        formatTag: "Rewarded Interstitial",
        cta: "មើល និងប្ដូរថ្មី",
      },
      {
        id: "sponsor_popup_boost",
        title: "ជំនួយ Sponsor Offer",
        desc: "បើកទំព័រឧបត្ថម្ភ Monetag ក្នុងផ្ទាំងថ្មី ដើម្បីទទួល +១៥ នាទី និង +60 XP។",
        rewardBadge: "+១៥ នាទី · +60 XP",
        formatTag: "Rewarded Popup",
        cta: "បើកការផ្ដល់ជូន",
      },
    ],
  },
};
