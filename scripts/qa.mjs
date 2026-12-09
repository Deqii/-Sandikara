import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const problems = [];
const passes = [];

const check = (name, condition, message) => {
  if (condition) passes.push(name);
  else problems.push(`${name}: ${message}`);
};

check(
  "html lang",
  /<html\b[^>]*\blang="[^"]+"/i.test(html),
  "missing <html lang=\"...\">"
);

check(
  "main landmark",
  /<main\b[^>]*\bid="main"/i.test(html),
  "missing <main id=\"main\"> landmark"
);

check(
  "skip link",
  /<a\b[^>]*class="skip-link"[^>]*href="#main"/i.test(html),
  "missing skip link pointing to #main"
);

const headings = [...html.matchAll(/<h([1-6])\b[^>]*>/gi)].map((match) =>
  Number(match[1])
);
const h1Count = headings.filter((level) => level === 1).length;
check("single h1", h1Count === 1, `expected exactly one <h1>, found ${h1Count}`);

let previous = 0;
let skipped = null;
for (const level of headings) {
  if (previous && level > previous + 1) {
    skipped = `h${previous} → h${level}`;
    break;
  }
  previous = level;
}
check(
  "heading order",
  skipped === null,
  `heading level skipped (${skipped})`
);

const images = [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0]);
check(
  "image alt text",
  images.every((tag) => /\balt=/.test(tag)),
  "found <img> without alt attribute"
);

const buttons = [...html.matchAll(/<button\b[^>]*>/gi)].map((match) => match[0]);
const untypedButtons = buttons.filter((tag) => !/\btype=/.test(tag));
check(
  "button types",
  untypedButtons.length === 0,
  `found ${untypedButtons.length} <button> without type attribute`
);

const ids = [...html.matchAll(/\bid="([^"]+)"/gi)].map((match) => match[1]);
const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
check(
  "unique ids",
  duplicateIds.length === 0,
  `duplicate id(s): ${[...new Set(duplicateIds)].join(", ")}`
);

check(
  "reduced motion CSS",
  /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/.test(
    readFileSync("css/base.css", "utf8")
  ),
  "missing prefers-reduced-motion media query in css/base.css"
);

if (problems.length > 0) {
  problems.forEach((problem) => console.error(`qa fail: ${problem}`));
  process.exit(1);
}

console.log(`qa ok (${passes.length} static accessibility check(s))`);
