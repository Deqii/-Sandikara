import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("js/animations.js", "utf8");

test("clean() tolerates a single Element before spreading", () => {
  assert.match(
    source,
    /targets\s+instanceof\s+Element\s*\?\s*\[targets\]/,
    "clean() must wrap a single Element in an array before iterating"
  );
});

test("h2 reveals pass a collection, not a bare element", () => {
  assert.doesNotMatch(
    source,
    /forEach\(\(heading\)\s*=>\s*reveal\(heading,\s*heading\)\)/,
    "reveal(heading, heading) passes a non-iterable element to clean()"
  );
  assert.match(
    source,
    /forEach\(\(heading\)\s*=>\s*reveal\(\[heading\],\s*heading\)\)/,
    "h2 reveals should pass [heading]"
  );
});
