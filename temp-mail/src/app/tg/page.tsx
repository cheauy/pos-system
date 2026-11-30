import TelegramMiniApp from "../../components/TelegramMiniApp";
import { getMonetagPublicConfig } from "../../lib/monetag.ts";

export const dynamic = "force-dynamic";

export default function TelegramMiniAppPage() {
  const config = getMonetagPublicConfig();
  return <TelegramMiniApp config={config} />;
}
