import test from "node:test";
import assert from "node:assert/strict";
import { handleInboundEmail, truncateUtf8 } from "../src/index.ts";

function makeMessage({ to = "alice.smith42@tumnob.site", from = "verify@example.com", rawText, rawSize, headers = {} }) {
  const bytes = new TextEncoder().encode(rawText);
  let rejectedReason = null;
  return {
    message: {
      to,
      from,
      rawSize: rawSize ?? bytes.byteLength,
      headers: new Headers(headers),
      raw: new ReadableStream({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      }),
      setReject(reason) {
        rejectedReason = reason;
      },
    },
    get rejectedReason() {
      return rejectedReason;
    },
  };
}

test("parses multipart MIME email and posts authenticated JSON to Temp Mailbox webhook", async () => {
  const rawMime = [
    "From: Security Team <noreply@service.example>",
    "To: hidden-list@other.example",
    "Subject: Your OTP is 008492",
    "Message-ID: <msg-123@service.example>",
    "Date: Mon, 30 Nov 2026 10:00:00 +0000",
    "MIME-Version: 1.0",
    'Content-Type: multipart/alternative; boundary="b1"',
    "",
    "--b1",
    "Content-Type: text/plain; charset=utf-8",
    "",
    "Your verification code is 008492.",
    "--b1",
    "Content-Type: text/html; charset=utf-8",
    "",
    "<p>Your verification code is <strong>008492</strong>.</p>",
    "--b1--",
  ].join("\r\n");

  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ status: "ok" }), { status: 200 });
  };

  try {
    const { message, rejectedReason } = makeMessage({
      to: "Alice.Smith42@TUMNOB.SITE",
      from: "bounce@service.example",
      rawText: rawMime,
      headers: { "message-id": "<msg-123@service.example>" },
    });
    await handleInboundEmail(message, {
      WEBHOOK_URL: "https://temp-mailbox.app/api/webhook/improvmx",
      ALLOWED_DOMAIN: "tumnob.site",
      WEBHOOK_SECRET: "secret-abc",
    });

    assert.equal(rejectedReason, null);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://temp-mailbox.app/api/webhook/improvmx");
    assert.equal(calls[0].headers["x-webhook-secret"], "secret-abc");
    assert.equal(calls[0].body.recipient, "alice.smith42@tumnob.site");
    assert.equal(calls[0].body.sender, "noreply@service.example");
    assert.equal(calls[0].body.subject, "Your OTP is 008492");
    assert.match(calls[0].body.text, /008492/);
    assert.match(calls[0].body.html, /<strong>008492<\/strong>/);
    assert.equal(calls[0].body["message-id"], "<msg-123@service.example>");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects foreign domains and oversized emails without calling webhook", async () => {
  let fetched = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    fetched = true;
    return new Response("ok", { status: 200 });
  };

  try {
    const foreign = makeMessage({ to: "user@evil.com", rawText: "Subject: Hi\r\n\r\nTest" });
    await handleInboundEmail(foreign.message, {
      WEBHOOK_URL: "https://temp-mailbox.app/api/webhook/improvmx",
      ALLOWED_DOMAIN: "tumnob.site",
    });
    assert.equal(foreign.rejectedReason, "Recipient domain not allowed");

    const huge = makeMessage({ to: "user@tumnob.site", rawText: "Subject: Big\r\n\r\nTest", rawSize: 15 * 1024 * 1024 });
    await handleInboundEmail(huge.message, {
      WEBHOOK_URL: "https://temp-mailbox.app/api/webhook/improvmx",
      ALLOWED_DOMAIN: "tumnob.site",
    });
    assert.equal(huge.rejectedReason, "Message exceeds size limit");
    assert.equal(fetched, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("truncates multibyte UTF-8 text cleanly without trailing replacement character", () => {
  const khmer = "ក".repeat(100); // 300 bytes
  const truncated = truncateUtf8(khmer, 10);
  assert.ok(new TextEncoder().encode(truncated).byteLength <= 10);
  assert.ok(!truncated.endsWith("\uFFFD"));
});
