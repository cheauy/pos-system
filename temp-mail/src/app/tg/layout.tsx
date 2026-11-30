import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Temp Mailbox · Telegram Mini App",
  description: "Instant 10-minute disposable @tumnob.site OTP inbox inside Telegram.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function TelegramLayout({ children }: { children: React.ReactNode }) {
  return children;
}
