# Chatbot UI & Gemini Serverless Proxy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the static `#chat` mockup with a working multi-turn Gemini assistant backed by a secure serverless proxy that never exposes `GEMINI_API_KEY` to the browser.

**Architecture:** A Vercel serverless function (`api/chat.js`) validates a capped conversation and calls Gemini through `@google/genai`, returning JSON. A vanilla ES module (`js/chatbot.js`) owns the widget: greeting + quick-reply chips, `sessionStorage` history, safe DOM text rendering, typing state, error fallback, and prefill of the existing consultation modal. All widget styles move from `css/sections.css` into `css/chat.css`. Pure logic is unit-tested with `node:test`; the handler is tested through dependency injection so tests never call Gemini.

**Tech Stack:** Vanilla HTML/CSS/JS (ES modules), Vercel serverless (`api/*.js`), `@google/genai` (dynamic import), Node `node:test`.

**Spec:** `https://github.com/Deqii/Sandikara/issues/7` (ISSUE-07) plus the approved behavior playback (greeting first, then quick replies).

## Global Constraints

- `GEMINI_API_KEY` is read only in `api/chat.js` via `process.env`; it must never appear in client code or responses.
- All client rendering of user/AI text uses `textContent` (no `innerHTML` with dynamic content).
- Gemini model: `gemini-2.5-flash`. Non-streaming JSON response `{ ok: true, reply }`.
- History caps: max 20 messages, max 4000 chars per message, max 16000 chars total.
- Greeting appears once per new session (when `sessionStorage` history is empty) followed by quick replies `Web`, `Mobile`, `Keduanya`.
- UI copy is Indonesian, matching existing site tone.
- `npm run check` must pass (no inline `style=`, balanced CSS braces, valid JS).
- Follow existing file patterns (`api/consult.js` handler style, `js/*.js` modules wired in `js/main.js`).

## Review Focus

- Empty or whitespace-only input submits must be rejected client-side and never sent.
- Oversized/malformed history must return a 400, not crash the function or call Gemini.
- Missing `GEMINI_API_KEY` must return a friendly, credential-free error and the UI must prompt "Langsung isi form".
- Network failure / non-JSON response in the browser must not throw uncaught or leave the typing indicator stuck.
- Quick-reply chips must disappear after a choice and not resend; prefill must survive the modal reset that happens when the consult modal opens.

---

### Task 1: Serverless Gemini proxy with validation

**Files:**
- Create: `api/chat.js`
- Test: `tests/api-chat.test.mjs`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces:
  - `parseBody(body) -> object`
  - `normalizeRole(role) -> 'user' | 'model' | null`
  - `sanitizeMessages(raw) -> { messages?: {role:'user'|'model', content:string}[], error?: string }`
  - `toGeminiContents(messages) -> {role:'user'|'model', parts:{text:string}[]}[]`
  - `createChatHandler(generate: (args:{apiKey:string, model:string, systemInstruction:string, contents:object[]}) => Promise<string>) -> (request, response) => Promise<void>`
  - `SYSTEM_INSTRUCTION: string`, `MODEL = 'gemini-2.5-flash'`
  - default export: the handler built with the real Gemini generator.

- [ ] **Step 1: Write the failing tests** in `tests/api-chat.test.mjs`

```js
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
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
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

test("sanitizeMessages trims, normalizes, and keeps only last 20", () => {
  const raw = Array.from({ length: 25 }, (_, i) => ({
    role: i % 2 === 0 ? "user" : "assistant",
    content: `  pesan ${i}  `,
  }));
  const { messages } = sanitizeMessages(raw);
  assert.equal(messages.length, 20);
  assert.equal(messages[0].content, "pesan 5");
  assert.equal(messages[1].role, "model");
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/api-chat.test.mjs`
Expected: FAIL — cannot find module `../api/chat.js`.

- [ ] **Step 3: Implement `api/chat.js`**

Export the constants and helpers above. `sanitizeMessages` must slice `raw` to the last 20, trim each `content`, reject unknown roles/empty/overlong, reject totals over 16000, and require the final message role to be `user`. `createChatHandler(generate)` is an async `(request, response)` that: rejects non-POST with 405 + `Allow: POST`; parses and validates (400 `{ok:false,status:"invalid",message}`); reads `process.env.GEMINI_API_KEY` (503 `{ok:false,status:"missing_key",...}` if absent); calls `generate({apiKey, model:MODEL, systemInstruction:SYSTEM_INSTRUCTION, contents:toGeminiContents(messages)})`; returns `{ok:true, reply: reply.trim()}` on success; and on throw/empty returns 502 `{ok:false,status:"upstream_error",...}`. The default export is `createChatHandler(defaultGenerate)` where `defaultGenerate` dynamically `import("@google/genai")`, constructs `new GoogleGenAI({apiKey})`, calls `ai.models.generateContent({model, contents, config:{systemInstruction, temperature:0.7, maxOutputTokens:512}})`, and returns `response.text`. `SYSTEM_INSTRUCTION` (Indonesian) must name "Sandikara", describe the studio's services (website, web app, mobile app, UI design, API/integration, hosting/maintenance, automation), stay on-topic, answer concisely, and steer serious leads to the consultation form.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/api-chat.test.mjs`
Expected: PASS (all tests).

- [ ] **Step 5: Run the syntax check**

Run: `npm run check`
Expected: `check ok (...)`.

- [ ] **Step 6: Commit**

```bash
git add api/chat.js tests/api-chat.test.mjs
git commit -m "feat: add Gemini chat proxy with validation"
```

---

### Task 2: Extract and extend chat widget styles

**Files:**
- Create: `css/chat.css`
- Modify: `css/sections.css:478-501` (remove moved rules)
- Modify: `index.html:13-18` (add stylesheet link)

**Interfaces:**
- Consumes: design tokens `var(--color-*)` already defined in `css/tokens.css`.
- Produces: class hooks used by Task 3/4: `.chat__messages`, `.chat__message`, `.chat__message--user`, `.chat__message--bot`, `.chat__chips`, `.chat__chip`, `.chat__typing`, `.chat__typing i`, `.chat__form`, `.chat__input`.

- [ ] **Step 1: Create `css/chat.css`** containing every `.fab__*` and `.chat__*` rule moved verbatim from `css/sections.css` lines 478-501, plus new rules: a scrollable `.chat__messages` (`flex:1; overflow-y:auto; padding:20px; display:flex; flex-direction:column; gap:14px; background:var(--color-bg)`); `.chat__message` base (max-width 82%, padding 12px 16px, border-radius 16px, font-size 15px, line-height 1.45, `white-space:pre-wrap`, `word-break:break-word`); `--user` (right-aligned, blue background, white text, radius `16px 16px 4px 16px`); `--bot` (left-aligned, `var(--color-sky-pale)`, radius `16px 16px 16px 4px`); `.chat__chips` (flex wrap, gap 8px); `.chat__chip` (reuse `c` button look with padding/cursor); `.chat__typing` (left-aligned pale bubble with flex gap); `.chat__typing i` (8px dot using existing control/sky colors); `.chat__form` (flex, gap 8px, margin `10px 0`); `.chat__input` (flex:1, height 44px, border `1px solid var(--color-control-border)`, radius 8px, padding `0 14px`, font inherit, box-sizing border-box, visible focus outline `2px solid var(--color-blue)`).

- [ ] **Step 2: Remove the moved rules** (`.fab__box-1` and `.chat__*` lines, including old `.chat__text-10/11/13`, `.chat__flex-12`, `.chat__box-15/16/17`, `.chat__flex-20/21`) from `css/sections.css`.

- [ ] **Step 3: Add the stylesheet link** in `index.html` `<head>` after `css/sections.css`: `<link href="css/chat.css" rel="stylesheet"/>`.

- [ ] **Step 4: Verify CSS integrity**

Run: `npm run check`
Expected: `check ok (...)` with no unbalanced braces or legacy selectors.

- [ ] **Step 5: Commit**

```bash
git add css/chat.css css/sections.css index.html
git commit -m "feat: move chat widget styles into chat.css"
```

---

### Task 3: Rebuild `#chat` markup and remove inline chat script

**Files:**
- Modify: `index.html:884-942` (widget markup)
- Modify: `index.html` bottom inline `<script>` (remove old chat open/close + GSAP block)

**Interfaces:**
- Consumes: classes from Task 2.
- Produces (DOM ids/content used by Task 4): `#chat`, `#fab`, `#chat-close`, `#chat-messages`, `#chat-form`, `#chat-input`, `#chat-consult`; a `role="log"` `aria-live="polite"` message container; a submit button inside the form.

- [ ] **Step 1: Replace the messages and input region** inside `#chat`: keep the header block (avatar, title, subtitle, close button — give the close button `id="chat-close"` and `type="button"`), replace the static messages with `<div class="chat__messages" id="chat-messages" role="log" aria-live="polite" aria-relevant="additions text"></div>`, and replace the fake `<div>Tulis pesan...</div>` with `<form class="chat__form" id="chat-form"><input class="chat__input" id="chat-input" name="message" type="text" autocomplete="off" aria-label="Tulis pesan" placeholder="Tulis pesan..."/><button aria-label="Kirim" class="b chat__box-22" type="submit">…svg…</button></form>`. Give the existing "Langsung isi form" link `id="chat-consult"` (keep `data-modal="consult"` and `href="#"`). Keep the privacy note.

- [ ] **Step 2: Remove the old inline chat script** that defines `const ch = $("#chat")`, the GSAP open animation, `fab.onclick`, close button handler, and Escape handler. Keep the GSAP CDN tags and `js/main.js` module script.

- [ ] **Step 3: Verify markup**

Run: `npm run check`
Expected: `check ok (...)` (no inline `style=` introduced).

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: rebuild chat widget markup with real input form"
```

---

### Task 4: Chatbot behavior, persistence, and consult prefill

**Files:**
- Create: `js/chatbot.js`
- Test: `tests/chatbot.test.mjs`
- Modify: `js/main.js`

**Interfaces:**
- Consumes: DOM ids from Task 3; `formatTranscript`/`inferService` below; consult form fields `#consult-form` (`elements.summary`, `elements.service`).
- Produces:
  - `formatTranscript(messages: {role, content}[]) -> string`
  - `inferService(messages: {role, content}[]) -> 'Website' | 'Aplikasi mobile' | 'Lainnya' | ''`
  - `initChatbot() -> void` (called from `js/main.js` after `initModal()`).

- [ ] **Step 1: Write failing tests** in `tests/chatbot.test.mjs`

```js
import test from "node:test";
import assert from "node:assert/strict";
import { formatTranscript, inferService } from "../js/chatbot.js";

test("formatTranscript labels roles and skips empty content", () => {
  const text = formatTranscript([
    { role: "user", content: "halo" },
    { role: "model", content: "hai" },
    { role: "model", content: "" },
  ]);
  assert.equal(text, "Pengunjung: halo\nAsisten: hai");
});

test("formatTranscript is safe for non-arrays", () => {
  assert.equal(formatTranscript(undefined), "");
});

test("inferService detects web, mobile, both, and unknown", () => {
  assert.equal(inferService([{ role: "user", content: "saya mau website" }]), "Website");
  assert.equal(inferService([{ role: "user", content: "aplikasi mobile android" }]), "Aplikasi mobile");
  assert.equal(inferService([{ role: "user", content: "web dan mobile" }]), "Lainnya");
  assert.equal(inferService([{ role: "user", content: "halo" }]), "");
});
```

- [ ] **Step 2: Run to verify failure**

Run: `node --test tests/chatbot.test.mjs`
Expected: FAIL — cannot find module `../js/chatbot.js`.

- [ ] **Step 3: Implement `js/chatbot.js`**

Implement `formatTranscript` (filter truthy `content`, map `user`→`Pengunjung`, else `Asisten`, join with `\n`) and `inferService` (lowercase all user content joined; web if `/web|website|situs/`, mobile if `/mobile|android|ios/`; both→`Lainnya`, mobile→`Aplikasi mobile`, web→`Website`, else `''`). Implement `initChatbot()` that: reads `#chat`, `#fab`, `#chat-close`, `#chat-messages`, `#chat-form`, `#chat-input`, `#chat-consult` and returns early if any core element is missing; loads history from `sessionStorage` key `sandikara.chat.messages` (JSON array, fail-safe to `[]`); if empty renders the greeting bot bubble and `Web`/`Mobile`/`Keduanya` chips, else renders stored history; renders via `textContent` only; appends DOM created with `createElement`; scrolls `#chat-messages` to bottom after each change; quick-reply click sends that label as a user message then removes the chip row; form submit trims input, ignores empty, appends user message, saves, shows typing indicator, `POST`s `{messages}` as JSON to `/api/chat`, and on success appends the trimmed `reply`; on any failure (non-ok, non-JSON, network) appends a friendly Indonesian error bubble that tells the user to use "Langsung isi form"; always hides the typing indicator in `finally` and re-enables submit. Persist to `sessionStorage` after each append. Wire open/close: `#fab` toggles hidden state and `aria-expanded`; `#chat-close` and `Escape` close. Add a document-level click listener (registered during `initChatbot`, which runs after `initModal`) that detects `#chat-consult`, then prefills `#consult-form` `elements.summary` with `formatTranscript(history)` and `elements.service` with `inferService(history)` when non-empty, then closes the widget — this ordering ensures the prefill survives the modal's own reset-on-open.

- [ ] **Step 4: Wire it up** in `js/main.js`: import `initChatbot` and call it after `initModal()`.

- [ ] **Step 5: Run tests and check**

Run: `node --test tests/chatbot.test.mjs` → PASS.
Run: `npm run check` → `check ok (...)`.

- [ ] **Step 6: Commit**

```bash
git add js/chatbot.js js/main.js tests/chatbot.test.mjs
git commit -m "feat: add chatbot behavior, history, and consult prefill"
```

---

### Task 5: Wire test/check scripts and final verification

**Files:**
- Modify: `package.json` (add `test` script)
- Modify: `scripts/check.mjs` (add new files to `required`)

**Interfaces:**
- Consumes: files from Tasks 1-4.
- Produces: `npm test` runs all tests; `npm run check` enforces presence of new files.

- [ ] **Step 1: Add `"test": "node --test tests/"`** to `package.json` scripts.

- [ ] **Step 2: Add** `"css/chat.css"`, `"js/chatbot.js"`, `"api/chat.js"` to the `required` array in `scripts/check.mjs`.

- [ ] **Step 3: Run everything**

Run: `npm run check` → `check ok (...)`.
Run: `npm test` → all tests pass.
Run: `git status` → only intended files changed.

- [ ] **Step 4: Commit**

```bash
git add package.json scripts/check.mjs
git commit -m "chore: add test script and required-file checks"
```

---

## Manual Verification (not automated)

Requires `npm install` and a real `.env` with `GEMINI_API_KEY`, then `npm run dev` (Vercel dev). Confirm: multi-turn chat replies, greeting-then-chips on first open, history survives reload within the session, missing-key path shows the friendly fallback, and "Langsung isi form" opens the consultation modal with summary (and inferred service) prefilled.
