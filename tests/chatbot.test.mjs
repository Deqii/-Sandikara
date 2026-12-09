import test from "node:test";
import assert from "node:assert/strict";
import { formatTranscript, inferService, fetchWithTimeout } from "../js/chatbot.js";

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

test("fetchWithTimeout aborts a hung request", async () => {
  let aborted = false;
  const stuckFetch = (url, options) =>
    new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => {
        aborted = true;
        reject(new Error("aborted"));
      });
    });
  await assert.rejects(
    fetchWithTimeout("/api/chat", { method: "POST" }, 10, stuckFetch),
    /aborted/
  );
  assert.equal(aborted, true);
});
