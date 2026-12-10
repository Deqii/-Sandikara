import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");

const linkTags = [...html.matchAll(/<link\b[^>]*>/gi)].map((match) => match[0]);
const attr = (tag, name) => {
  const match = tag.match(new RegExp(`\\b${name}="([^"]*)"`, "i"));
  return match ? match[1] : null;
};
const iconLinks = linkTags.filter((tag) =>
  /\brel="(?:icon|apple-touch-icon)"/i.test(tag)
);

test("favicon svg asset exists and uses brand blue", () => {
  assert.ok(existsSync("assets/favicon.svg"), "assets/favicon.svg is missing");
  const svg = readFileSync("assets/favicon.svg", "utf8");
  assert.match(svg, /<svg\b/i);
  assert.match(svg, /viewBox="0 0 32 32"/i);
  assert.match(svg, /#005a9c/i);
});

test("apple-touch-icon is a 180x180 png", () => {
  assert.ok(existsSync("assets/apple-touch-icon.png"), "assets/apple-touch-icon.png is missing");
  const png = readFileSync("assets/apple-touch-icon.png");
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 180);
  assert.equal(png.readUInt32BE(20), 180);
});

test("index.html links an svg favicon", () => {
  const svgLink = iconLinks.find(
    (tag) => attr(tag, "rel") === "icon" && attr(tag, "href") === "assets/favicon.svg"
  );
  assert.ok(svgLink, "missing <link rel=\"icon\" href=\"assets/favicon.svg\">");
  assert.equal(attr(svgLink, "type"), "image/svg+xml");
});

test("index.html links an apple-touch-icon", () => {
  const appleLink = iconLinks.find(
    (tag) =>
      attr(tag, "rel") === "apple-touch-icon" &&
      attr(tag, "href") === "assets/apple-touch-icon.png"
  );
  assert.ok(appleLink, "missing apple-touch-icon link");
});

test("index.html declares navy theme-color", () => {
  const meta = html.match(/<meta\b[^>]*name="theme-color"[^>]*>/i);
  assert.ok(meta, "missing <meta name=\"theme-color\">");
  assert.match(meta[0], /content="#0b2239"/i);
});

test("every icon link resolves to an existing asset (no 404)", () => {
  assert.ok(iconLinks.length > 0, "no icon links found in index.html");
  for (const tag of iconLinks) {
    const href = attr(tag, "href");
    assert.ok(href, `icon link without href: ${tag}`);
    assert.ok(existsSync(href), `icon link points to missing file: ${href}`);
  }
});
