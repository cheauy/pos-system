export const INFO_PAGES = [
  { slug: "privacy-policy", section: "privacy", description: "How Temp Mailbox handles temporary messages, diagnostic logs, browser storage, advertising cookies and privacy requests." },
  { slug: "terms-of-service", section: "terms", description: "Rules for lawful testing and verification, public inbox access, message expiry and acceptable use of Temp Mailbox." },
  { slug: "about", section: "about", description: "About Temp Mailbox, its public disposable inboxes, and Khmer and English support at temp-mailbox.app." },
  { slug: "contact", section: "contact", description: "Contact Temp Mailbox support for delivery issues, privacy requests and advertising enquiries at support@temp-mailbox.app." },
  { slug: "abuse-report", section: "abuse", description: "Report phishing, spam, impersonation or misuse of a Temp Mailbox address without sharing passwords or verification codes." },
] as const;

export const HOME_SECTIONS = [
  {
    title: "How Instant Temp Mail Works",
    paragraphs: [
      "Temp Mailbox gives you a free temp mail address on tumnob.site for short tasks that do not need a permanent mailbox. Choose a username, copy the complete address, and use it with a service that permits disposable email. Keep this page open while you wait for a message. The inbox checks for new mail every four seconds when the page is visible, so you usually do not need to press Refresh. Delivery still depends on the sender and the receiving provider; a temporary address does not guarantee that every website will accept it.",
      "When a supported verification message arrives, the reader highlights a detected four-to-eight-digit OTP and preserves leading zeroes. You can copy the code or read the message to confirm it is the right one. Automatic extraction is a convenience rather than proof that a sender is trustworthy. Messages expire after 10 minutes, and each address holds at most 20 messages. Creating another address does not move old messages into the new inbox. Save anything you are allowed to keep before the message expires, because expired or deleted mail cannot be recovered here.",
      "Looking for a 10 minute mail service or temp mail in Cambodia? This service offers a Khmer and English interface, a live 10-minute countdown timer on your inbox box, and automatic 10-minute message expiry on tumnob.site. Choose the tool that fits the task, check whether the website accepts disposable email, and keep a permanent mailbox for any account you will need again.",
    ],
  },
  {
    title: "Cybersecurity & Privacy Protection",
    paragraphs: [
      "A disposable email can reduce how often you share your everyday address with unfamiliar services. This is useful for a short product evaluation or an optional newsletter trial, but it is not an anonymous identity, a private mailbox, or end-to-end encryption. These inboxes are public: anyone who knows an address can read or delete its messages. Never use one for banking, medical information, password resets, important accounts, or long-term account recovery. A realistic username makes an address readable; it does not make access private.",
      "The message viewer removes scripts, forms, remote images, links and unsafe HTML attributes before displaying email content. This reduces exposure to active content and tracking images, but it cannot establish that a message is honest. Check the expected sender and the context before using a code. The application temporarily stores messages to deliver the service and does not write email contents or OTPs into its diagnostic logs. Hosting and mail providers may keep operational records under their own policies. Read the Privacy Policy for the difference between message expiry, browser preferences, advertising cookies and provider retention.",
    ],
  },
  {
    title: "Disposable Emails for Developer & QA Testing",
    paragraphs: [
      "Developers can use disposable email for authorized manual checks of registration forms, notification templates and email verification flows. Give each test run a distinct address, use synthetic customer information, and record the expected sender, subject and outcome. A clean inbox helps a tester tell whether a welcome message arrived for the current run instead of accidentally reading an older code. Confirm the complete address in both the form and the inbox, especially when testing multiple domains or switching between staging environments.",
      "For automated QA testing, treat this public service as a lightweight manual companion rather than an unlimited test-mail API. The shared inbox read and delete limit is 30 requests per minute per IP. Parallel jobs can exhaust that allowance even when each job looks modest on its own. Respect Retry-After responses, avoid tight retry loops, and never use production customer data. High-volume, confidential or deterministic integration tests belong in a mail capture tool or a dedicated test-mail system you control. For a practical checklist covering test isolation, OTP assertions and failure diagnosis, read our disposable email testing guide.",
      "Separate transport checks from parser checks. A local fixture can verify that a leading-zero code survives extraction without waiting for an external sender. A small delivery check can then confirm that your staging application reaches the intended recipient. Record the test environment, expected outcome and failure stage rather than copying a complete message into an issue tracker. This keeps bug reports useful while reducing unnecessary disclosure, and helps your team distinguish a template regression from a delayed email or an unrelated provider outage.",
    ],
  },
];

export const HOME_FAQS = [
  { question: "Is Temp Mailbox free to use?", answer: "Yes. You can create an address, receive permitted email and copy detected OTPs without paying or creating an account. There is no active paid VIP subscription. Availability and email delivery are not guaranteed, and this temporary inbox should not replace your main mailbox." },
  { question: "How long do emails remain available?", answer: "Messages expire after 10 minutes and may be deleted sooner. An inbox holds up to 20 messages, so older messages can also be removed when that limit is reached. Expired or deleted messages cannot be restored through this service. Browser preferences can remain on your device after mail expires." },
  { question: "Can other people read my inbox?", answer: "Yes. An address is enough to read or delete this public inbox. There is no password protecting an individual mailbox. Avoid private documents, financial information and any verification code that would grant access to an account you need to keep secure." },
  { question: "Why has a verification email or OTP not appeared?", answer: "First check the full recipient address and selected domain. The sender may delay delivery, reject disposable addresses, or use a code format the extractor does not recognize. Read the message itself when available. A green domain status describes our receiving configuration; it does not guarantee that a particular sender accepts the address." },
  { question: "Can I use this for automated QA testing?", answer: "Use it only for authorized, low-volume tests with synthetic data and services that allow temporary addresses. Respect the shared 30-per-minute polling limit and isolate test runs. A dedicated mail testing platform is a better fit for private data, parallel CI jobs or strict delivery-time guarantees." },
  { question: "Can I send emails or recover an expired address?", answer: "This is a receive-only service. It does not send messages or provide password recovery for third-party accounts. You can enter a previously used address again, but that does not recover expired messages or reserve the address. Use a permanent mailbox for accounts you plan to keep." },
];

export const GUIDE_SECTIONS = [
  { title: "1. Define a test you are allowed to run", paragraphs: [
    "Begin with an application and environment your team owns or has permission to test. Check that the receiving service allows disposable addresses. State a concrete result: a new staging user should receive one verification email, the displayed code should match the email, and a successful verification should move that user into the expected state. Avoid registering bulk accounts on unrelated services or using temporary mail to bypass restrictions. A passing mailbox check is useful only when it supports a lawful, repeatable product test.",
    "Use made-up names and other synthetic details. Never paste a customer export, real password, payment information or production recovery code into a public test inbox. If your scenario requires sensitive fixtures, stop and use a private mail capture environment instead. Document the boundary in the test plan so another engineer does not mistake a convenient public address for an authenticated team mailbox.",
  ] },
  { title: "2. Isolate the recipient and the expected message", paragraphs: [
    "Create a distinct address for each run and copy it directly into the application under test. Keep the chosen domain and username together in your test record. Before submitting, confirm the inbox is empty. Reusing one mailbox for several jobs makes a late email from an earlier run easy to confuse with the current result. If multiple people share an IP address, coordinate their checks: Temp Mailbox limits inbox reads and deletions together to 30 requests per minute per IP.",
    "Identify the email by more than the presence of any numeric string. Check the expected sender, subject, approximate receipt time and intended recipient. A marketing footer or unrelated notification can contain numbers that resemble a verification code. The app highlights likely four-to-eight-digit OTPs, but a tester should still compare the highlighted value with the surrounding message. Preserve leading zeroes by treating a code as a string in assertions and bug reports.",
  ] },
  { title: "3. Separate transport failures from product failures", paragraphs: [
    "Start timing when the application submits the message, not when the tester opens the mailbox. If the message is missing, inspect your own application's send result and staging mail-provider dashboard before repeatedly refreshing the inbox. A valid receiving-domain configuration does not prove the sender dispatched a message, and some providers reject disposable recipients. Record which step failed: send request, provider acceptance, delivery, rendering, code extraction or verification. This makes a delivery incident easier to distinguish from a broken registration form.",
    "Allow for the visible inbox's four-second polling interval when estimating arrival time. The app pauses background polling when the page is hidden, so another browser tab can change when a message becomes visible. Do not turn a slow email into hundreds of requests. Respect rate-limit responses and choose a bounded timeout suitable for the test environment. Avoid using this public service as a production availability monitor or as the mail backend for a busy continuous-integration pipeline.",
  ] },
  { title: "4. Check rendering, expiry and cleanup", paragraphs: [
    "Read the received message on narrow and wide screens. Verify the subject remains understandable, the code is visible, and the expected text survives sanitization. This inbox removes active content, remote images and links, so it is useful for checking readable text but does not reproduce every feature of a full email client. Use your dedicated email preview tools to validate complex responsive templates, tracking behavior, accessibility across mail clients or pixel-level design. A safe temporary reader and an email rendering laboratory solve different parts of the workflow.",
    "Finally, remove the disposable fixture when your check is complete and record the result without copying unnecessary message contents into logs. Messages expire within 10 minutes and an inbox keeps at most 20, so use a controlled test store when you need repeatable expiry or flood tests. Keep long-term account recovery on a permanent mailbox. Treat this checklist as a practical manual test aid, and move to a private, deterministic mail test system when your volume, confidentiality or reliability requirements grow.",
  ] },
];

export const GUIDE_PAGES = [
  {
    slug: "disposable-email-testing",
    label: "Developer & QA testing guide",
    title: "Disposable Email for Developer & QA Testing | Temp Mailbox",
    description: "A practical checklist for authorized disposable email testing: isolate fixtures, verify OTPs, diagnose delivery and protect customer data.",
  },
  {
    slug: "receive-otp-online",
    label: "Receive OTP online guide",
    title: "How to Receive OTP Codes Online with Temp Mail | Temp Mailbox",
    description: "Step-by-step guide to receiving 4 to 8 digit verification codes online on tumnob.site with four-second live polling and safe public-inbox rules.",
  },
  {
    slug: "10-minute-mail",
    label: "10 minute mail guide",
    title: "10 Minute Mail Guide: Expiry, Extensions & Privacy | Temp Mailbox",
    description: "Understand how 10 minute temporary email works: 10-minute message TTL, 20-message cap, energy timer extensions, and when to use permanent mail.",
  },
] as const;

export const OTP_GUIDE_SECTIONS = [
  {
    title: "1. Choose a fresh address before requesting a code",
    paragraphs: [
      "When you need to receive an OTP online for a short product trial, newsletter preview, or one-time sign-up form, start by creating a distinct address on tumnob.site. You can copy the instant address displayed on the CRT console or press New Random to generate a readable two-digit username. Using a fresh address for each task keeps incoming verification emails easy to identify, reduces clutter in the Loot Inbox, and prevents older messages from getting mixed up with your current request.",
      "Before pasting the address into another service, verify that the third-party website permits disposable addresses and check that the username follows standard formatting rules: one to sixty-four letters, numbers, dots, underscores, or hyphens without consecutive dots. Temp Mailbox normalizes addresses to lowercase automatically so typing mixed case in a registration form still routes cleanly to the same inbox. Remember that choosing a human-style name makes the address easier to read, not private or reserved exclusively for you.",
      "If you are testing multiple forms side by side on mobile, you can also open the Temp Mailbox Telegram Mini App or switch usernames cleanly in the console without clearing an earlier inbox unless you press Delete Now. Keep your chosen full address visible on screen until the verification flow completes so you never mistype a letter or paste an outdated address from clipboard history.",
    ],
  },
  {
    title: "2. Keep the inbox open for four-second live updates",
    paragraphs: [
      "Temp Mailbox polls the inbox every four seconds whenever the browser tab is visible, pausing background requests when you switch away to save mobile data and stay comfortably within the shared 30-requests-per-minute IP limit. Keeping the inbox open or returning directly to the tab after submitting a verification form lets new messages appear promptly without hammering the Refresh button.",
      "When a message arrives, the reader inspects the subject and sanitized body to highlight likely four-to-eight-digit verification codes while preserving leading zeroes, such as codes beginning with 00 or 000. Always open the full message and check the sender name, subject line, receipt time, and surrounding instructions before copying a code, because automated extraction is a convenience reading aid rather than proof that a sender is trustworthy or that a numeric string is definitely your OTP.",
      "Both the inbox list row and the centered OTP Hero Box inside the Message Reader offer one-tap copy buttons so you can transfer codes into mobile sign-up screens without retyping digits or losing leading zeroes. On the desktop and mobile web console, copying an address or OTP also updates your local XP progress bar purely as a lightweight browser preference.",
    ],
  },
  {
    title: "3. Protect sensitive accounts and respect public limits",
    paragraphs: [
      "Every temporary inbox on temp-mailbox.app is public and receive-only. Anyone who knows or guesses the exact address can view or delete its messages, even when the username looks like a real person's name. Never use a disposable inbox for banking, payment wallets, government portals, healthcare records, password resets, cloud backups, or any account you expect to keep long term.",
      "Before rendering HTML emails, the viewer strips scripts, event handlers, forms, remote tracking images, links, and inline styles to reduce active security risks and tracking pixels. Messages expire automatically within 10 minutes, and each inbox retains at most 20 messages before older entries are evicted. If you are waiting for a delayed OTP, you can extend the console energy timer up to 60 minutes, though previously expired server messages cannot be recovered.",
      "Additionally, our application logs do not record recipient addresses, message bodies, or verification codes in diagnostic output. However, hosting and inbound email infrastructure maintain their own operational records under separate policies, so temporary mail should never be treated as anonymous or encrypted communication.",
    ],
  },
  {
    title: "4. Troubleshoot missing verification emails",
    paragraphs: [
      "If an expected OTP does not show up within a minute, confirm the exact local-part and @tumnob.site domain you entered on the sending website. Check whether the sender rejects disposable domains, blocks free mail routes, or requires clicking a resend button after a short cooldown period. Remember that Temp Mailbox cannot send outgoing email, reset external passwords, or bypass a third-party website's registration policies.",
      "When finished with a short verification check, use Delete Now to clear the public inbox immediately so nobody opening the same address within the 10-minute window sees your confirmation email. If you are in Cambodia or prefer Khmer navigation, switch the header toggle at any time between English and Khmer (ភាសាខ្មែរ) without losing your active inbox or interrupting live message polling.",
    ],
  },
];

export const TEN_MIN_GUIDE_SECTIONS = [
  {
    title: "1. How the 10-minute inbox timer and message TTL work",
    paragraphs: [
      "A 10 minute mail service gives you a disposable mailbox designed strictly for short-lived verification tasks. On Temp Mailbox, every delivered message has a strict 10-minute server time-to-live (TTL) measured from its receipt timestamp, and each inbox stores up to 20 recent messages. Once 10 minutes pass, or once you press Delete Now, the message is removed from storage and cannot be restored through the application.",
      "On screen, the Energy Timer tracks your active browsing session starting at 10 minutes. Pressing +10 min refills the countdown timer up to a 60-minute console ceiling so your browser stays ready while waiting on a slow sender. Note that extending the UI timer keeps your local address active and visible; it does not extend the 10-minute server retention window of emails that have already arrived.",
      "When the timer hits zero, the console displays an expiration notice so you can immediately press +10 min to keep listening on the same address or press New Random to start with a fresh username and a clean 10-minute session.",
    ],
  },
  {
    title: "2. Switching inboxes vs clearing an existing address",
    paragraphs: [
      "Editing the username field or rolling New Random switches your view to a different @tumnob.site inbox without deleting messages stored under the previous address. This behavior makes it straightforward to compare separate test runs or separate quick sign-ups without losing an email you already received within the past few minutes.",
      "If you want to erase all currently stored messages for a specific address before leaving a shared computer or ending a QA session, click Delete Now and confirm deletion. Clearing an inbox removes its stored messages immediately, resets your local countdown to 10 minutes, and stops those messages from appearing again.",
      "Your browser stores only lightweight local preferences—your active address, selected language, light or dark theme, sound toggle, and XP counter—in local storage. Temp Mailbox runs on an isolated receiving domain (tumnob.site) separate from the web application hostname (temp-mailbox.app) and never passes inbox addresses, email bodies, or verification codes to advertising frames.",
    ],
  },
  {
    title: "3. Choosing between 10 minute mail and a permanent mailbox",
    paragraphs: [
      "Disposable 10-minute addresses are well suited for evaluating an optional newsletter, checking a one-time demo download, or running low-volume manual verification tests with synthetic fixtures. They help keep marketing clutter out of your primary inbox and reduce how often your everyday email address is shared across unfamiliar signup forms or short-lived trial portals.",
      "By contrast, any account tied to money, cloud storage, work identity, social recovery, software licenses, or recurring receipts requires a private, password-protected permanent mailbox with multi-factor authentication. Because public temporary inboxes have no login or ownership lock, never rely on a 10 minute mail address for long-term account access, password recovery, or confidential correspondence.",
      "Some websites also maintain disposable-domain filters and refuse temporary addresses altogether. Temp Mailbox focuses on clean DNS configuration and honest deliverability reporting on tumnob.site rather than promising that every third-party service will accept disposable email.",
    ],
  },
  {
    title: "4. Mobile access in browser and Telegram Mini App",
    paragraphs: [
      "Temp Mailbox works natively on desktop and mobile browsers in both English and Khmer, with responsive layouts, high-contrast light and dark modes, and single-tap copy buttons for your address and detected OTP codes. Whether you open the homepage directly or follow a guide link, the workspace renders server-side for fast initial paint and predictable layout stability.",
      "For quick mobile access inside Telegram, you can also open the dedicated Temp Mailbox Telegram Mini App, which connects to the same @tumnob.site receiving infrastructure without adding any permanent account requirement. Whichever interface you choose, treat public temporary inboxes strictly as disposable utilities: verify the expected sender, copy only the code or confirmation you need, clear finished inboxes promptly, and keep important credentials inside a private mailbox you control.",
      "If you run automated staging workflows or need deterministic retention longer than 10 minutes, use our developer checklist on the QA testing guide or route test mail to a private mail capture server you control. Keeping 10 minute mail focused on quick manual sign-ups and low-volume checks ensures predictable speed, simple cleanup, and a clean separation from your everyday personal inbox.",
    ],
  },
];
