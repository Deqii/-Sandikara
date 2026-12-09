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
