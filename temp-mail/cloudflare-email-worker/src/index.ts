import PostalMime from "postal-mime";

const MAX_BODY_BYTES = 200 * 1024;
const MAX_RAW_EMAIL_BYTES = 10 * 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8");

export function truncateUtf8(value: string, maxBytes: number): string {
  const bytes = encoder.encode(value);
  if (bytes.byteLength <= maxBytes) return value;
  return decoder.decode(bytes.subarray(0, maxBytes)).replace(/\uFFFD$/, "");
}

function normalizeAddress(value: string | undefined | null): string {
  if (!value) return "";
  const match = value.match(/<([^<>]+)>/);
  return (match?.[1] ?? value).trim().toLowerCase();
}

export async function parseInboundMessage(
  recipient: string,
  envelopeFrom: string,
  headers: Headers,
  raw: ArrayBuffer,
) {
  const parsed = await PostalMime.parse(raw);
  const senderCandidate = normalizeAddress(parsed.from?.address) || normalizeAddress(envelopeFrom);
  const sender = senderCandidate && senderCandidate.includes("@")
    ? senderCandidate.slice(0, 320)
    : "mailer-daemon@unknown.invalid";

  const subject = (parsed.subject || headers.get("subject") || "").slice(0, 1000);
  const text = truncateUtf8(parsed.text || "", MAX_BODY_BYTES);
  const html = truncateUtf8(parsed.html || "", MAX_BODY_BYTES);
  const rawMessageId = (headers.get("message-id") || parsed.messageId || "").trim().slice(0, 1000);

  let timestamp = Date.now();
  if (parsed.date) {
    const parsedTime = Date.parse(parsed.date);
    if (Number.isFinite(parsedTime) && parsedTime > 0) {
      timestamp = Math.min(parsedTime, Date.now());
    }
  }

  return {
    recipient,
    sender,
    subject,
    text,
    html,
    timestamp,
    ...(rawMessageId ? { "message-id": rawMessageId } : {}),
  };
}

interface WorkerSecrets {
  WEBHOOK_SECRET?: string;
}

type EmailEnv = Env & WorkerSecrets;

export async function handleInboundEmail(
  message: ForwardableEmailMessage,
  env: EmailEnv,
): Promise<void> {
  const allowedDomain = (env.ALLOWED_DOMAIN || "tumnob.site").trim().toLowerCase();
  const recipient = normalizeAddress(message.to);
  const domain = recipient.split("@").at(-1) || "";

  if (!recipient || domain !== allowedDomain) {
    console.log(JSON.stringify({ event: "rejected_domain", allowedDomain }));
    message.setReject("Recipient domain not allowed");
    return;
  }

  if (message.rawSize > MAX_RAW_EMAIL_BYTES) {
    console.log(JSON.stringify({ event: "rejected_oversize", rawSize: message.rawSize }));
    message.setReject("Message exceeds size limit");
    return;
  }

  // Buffer single-use ReadableStream once before parsing.
  const raw = await new Response(message.raw).arrayBuffer();
  const payload = await parseInboundMessage(recipient, message.from, message.headers, raw);

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (env.WEBHOOK_SECRET) headers["x-webhook-secret"] = env.WEBHOOK_SECRET;

  const response = await fetch(env.WEBHOOK_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    console.error(JSON.stringify({ event: "webhook_failed", status: response.status, domain }));
    throw new Error(`Temp Mailbox webhook responded with status ${response.status}`);
  }

  console.log(JSON.stringify({ event: "forwarded", status: response.status, domain }));
}

export default {
  async email(message: ForwardableEmailMessage, env: EmailEnv): Promise<void> {
    await handleInboundEmail(message, env);
  },
} satisfies ExportedHandler<EmailEnv>;
