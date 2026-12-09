import test from "node:test";
import assert from "node:assert/strict";
import {
  parseBody,
  normalizeRole,
  sanitizeMessages,
  toGeminiContents,
  createChatHandler,
  MODEL,
} from "../api/chat.js";

function mockResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, value) {
      this.headers[key] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test("parseBody parses JSON strings and passes objects through", () => {
  assert.deepEqual(parseBody('{"a":1}'), { a: 1 });
  assert.deepEqual(parseBody({ a: 1 }), { a: 1 });
  assert.deepEqual(parseBody("not json"), {});
  assert.deepEqual(parseBody(undefined), {});
});

test("normalizeRole maps assistant to model and rejects unknown", () => {
  assert.equal(normalizeRole("user"), "user");
  assert.equal(normalizeRole("assistant"), "model");
  assert.equal(normalizeRole("model"), "model");
  assert.equal(normalizeRole("system"), null);
});

test("sanitizeMessages rejects non-array and empty input", () => {
  assert.match(sanitizeMessages(undefined).error, /tidak valid/);
  assert.match(sanitizeMessages([]).error, /kosong/);
});

test("sanitizeMessages trims, normalizes, and keeps only last 20 then drops leading model", () => {
  const raw = Array.from({ length: 25 }, (_, i) => ({
    role: i % 2 === 0 ? "user" : "assistant",
    content: `  pesan ${i}  `,
  }));
  const { messages } = sanitizeMessages(raw);
  assert.equal(messages.length, 19);
  assert.equal(messages[0].content, "pesan 6");
  assert.equal(messages[0].role, "user");
  assert.equal(messages[messages.length - 1].role, "user");
});

test("sanitizeMessages merges consecutive same-role turns", () => {
  const { messages } = sanitizeMessages([
    { role: "user", content: "halo" },
    { role: "user", content: "saya mau website" },
  ]);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].role, "user");
  assert.match(messages[0].content, /halo/);
  assert.match(messages[0].content, /website/);
});

test("sanitizeMessages rejects empty, overlong, and non-user-final messages", () => {
  assert.match(sanitizeMessages([{ role: "user", content: "  " }]).error, /kosong/);
  assert.match(
    sanitizeMessages([{ role: "user", content: "x".repeat(4001) }]).error,
    /terlalu panjang/
  );
  assert.match(
    sanitizeMessages([
      { role: "user", content: "halo" },
      { role: "assistant", content: "hai" },
    ]).error,
    /terakhir/
  );
});

test("sanitizeMessages rejects over the total length limit", () => {
  const raw = Array.from({ length: 10 }, () => ({
    role: "user",
    content: "a".repeat(2000),
  }));
  assert.match(sanitizeMessages(raw).error, /terlalu panjang/);
});

test("toGeminiContents builds parts objects", () => {
  assert.deepEqual(toGeminiContents([{ role: "user", content: "halo" }]), [
    { role: "user", parts: [{ text: "halo" }] },
  ]);
});

test("handler returns 405 for non-POST", async () => {
  const handler = createChatHandler(async () => "hi");
  const res = mockResponse();
  await handler({ method: "GET" }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, "POST");
});

test("handler returns 400 for invalid payload", async () => {
  const handler = createChatHandler(async () => "hi");
  const res = mockResponse();
  await handler({ method: "POST", body: { messages: [] } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.status, "invalid");
});

test("handler returns 503 when the API key is missing", async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const handler = createChatHandler(async () => "hi");
    const res = mockResponse();
    await handler(
      { method: "POST", body: { messages: [{ role: "user", content: "halo" }] } },
      res
    );
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.status, "missing_key");
  } finally {
    if (previous !== undefined) process.env.GEMINI_API_KEY = previous;
  }
});

test("handler calls Gemini and returns the reply", async () => {
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-key";
  try {
    let received;
    const handler = createChatHandler(async (args) => {
      received = args;
      return "  Balasan asisten  ";
    });
    const res = mockResponse();
    await handler(
      { method: "POST", body: { messages: [{ role: "user", content: "halo" }] } },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { ok: true, reply: "Balasan asisten" });
    assert.equal(received.apiKey, "test-key");
    assert.equal(received.model, MODEL);
    assert.deepEqual(received.contents, [{ role: "user", parts: [{ text: "halo" }] }]);
    assert.ok(received.systemInstruction.includes("Sandikara"));
  } finally {
    if (previous !== undefined) process.env.GEMINI_API_KEY = previous;
    else delete process.env.GEMINI_API_KEY;
  }
});

test("handler returns 502 when Gemini throws or returns empty", async () => {
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-key";
  try {
    const throwing = createChatHandler(async () => {
      throw new Error("boom");
    });
    const res1 = mockResponse();
    await throwing(
      { method: "POST", body: { messages: [{ role: "user", content: "halo" }] } },
      res1
    );
    assert.equal(res1.statusCode, 502);
    assert.equal(res1.body.status, "upstream_error");

    const empty = createChatHandler(async () => "   ");
    const res2 = mockResponse();
    await empty(
      { method: "POST", body: { messages: [{ role: "user", content: "halo" }] } },
      res2
    );
    assert.equal(res2.statusCode, 502);
  } finally {
    if (previous !== undefined) process.env.GEMINI_API_KEY = previous;
    else delete process.env.GEMINI_API_KEY;
  }
});
