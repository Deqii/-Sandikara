import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const required = [".env.example", ".gitignore", "package.json", "index.html"];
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

if (failed) process.exit(1);
console.log(`check ok (${checked} script file(s) validated)`);
