import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const required = [
  ".env.example",
  ".gitignore",
  "package.json",
  "index.html",
  "assets/favicon.svg",
  "assets/apple-touch-icon.png",
  "css/tokens.css",
  "css/base.css",
  "css/components.css",
  "css/sections.css",
  "css/responsive.css",
  "css/chat.css",
  "js/chatbot.js",
  "api/chat.js",
];
let failed = false;

for (const file of required) {
  if (!existsSync(file)) {
    console.error(`missing: ${file}`);
    failed = true;
  }
}

let checked = 0;
for (const dir of ["js", "api", "scripts"]) {
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".js") && !file.endsWith(".mjs")) continue;
    execFileSync(process.execPath, ["--check", join(dir, file)], { stdio: "inherit" });
    checked += 1;
  }
}

if (existsSync("css")) {
  for (const file of readdirSync("css")) {
    if (!file.endsWith(".css")) continue;
    const css = readFileSync(join("css", file), "utf8");
    if (css.includes("[style*=")) {
      console.error(`legacy attribute selector in css/${file}`);
      failed = true;
    }
    let depth = 0;
    for (const char of css) {
      if (char === "{") depth += 1;
      else if (char === "}") depth -= 1;
      if (depth < 0) break;
    }
    if (depth !== 0) {
      console.error(`unbalanced braces in css/${file}`);
      failed = true;
    }
    checked += 1;
  }
}

if (existsSync("index.html")) {
  const html = readFileSync("index.html", "utf8");
  if (/\sstyle\s*=/.test(html)) {
    console.error("inline style attribute found in index.html");
    failed = true;
  }
  if (html.includes("[style*=")) {
    console.error("legacy [style*=...] selector found in index.html");
    failed = true;
  }
}

if (failed) process.exit(1);
console.log(`check ok (${checked} file(s) validated)`);
