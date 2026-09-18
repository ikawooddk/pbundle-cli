import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { collectPartials, resolveTemplate } from "../src/bundle.ts";

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "pbundle-"));
  for (const [path, body] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, body, "utf8");
  }
  return root;
}

test("collects markdown partials with relative keys", () => {
  const root = fixture({
    "tone/concise.md": "Be brief.",
    "rules/json-only.md": "Answer with JSON.",
    "notes.txt": "ignored",
  });
  try {
    const partials = collectPartials(root);
    assert.deepEqual([...partials.keys()].sort(), ["rules/json-only", "tone/concise"]);
    assert.equal(partials.get("tone/concise"), "Be brief.");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("expands a single include", () => {
  const partials = new Map([["tone/concise", "Be brief."]]);
  const result = resolveTemplate("System.\n\n@include(tone/concise)\n", partials);
  assert.equal(result.text, "System.\n\nBe brief.\n");
  assert.deepEqual(result.missing, []);
});

test("expands nested includes", () => {
  const partials = new Map([
    ["outer", "outer start\n@include(inner)\nouter end"],
    ["inner", "inner body"],
  ]);
  const result = resolveTemplate("@include(outer)", partials);
  assert.equal(result.text, "outer start\ninner body\nouter end");
});

test("leaves unknown includes in place and lists them", () => {
  const result = resolveTemplate("hi @include(missing/one)", new Map());
  assert.equal(result.text, "hi @include(missing/one)");
  assert.deepEqual(result.missing, ["missing/one"]);
});

test("throws on a circular include", () => {
  const partials = new Map([
    ["a", "@include(b)"],
    ["b", "@include(a)"],
  ]);
  assert.throws(() => resolveTemplate("@include(a)", partials), /circular partial: a -> b -> a/);
});
