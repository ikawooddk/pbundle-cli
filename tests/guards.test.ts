import test from "node:test";
import assert from "node:assert/strict";
import { resolveTemplate } from "../src/bundle.ts";

const partials = new Map<string, string>([
  ["loop/a", "a @include(loop/b)"],
  ["loop/b", "b @include(loop/a)"],
  ["deep/one", "@include(deep/two)"],
  ["deep/two", "@include(deep/three)"],
  ["deep/three", "bottom"],
]);

test("cycle errors name the full chain", () => {
  assert.throws(() => resolveTemplate("@include(loop/a)", partials), /circular partial: loop\/a -> loop\/b -> loop\/a/);
});

test("nesting limit stops runaway includes", () => {
  assert.throws(() => resolveTemplate("@include(deep/one)", partials, { maxDepth: 2 }), /deeper than 2/);
});

test("missing partials are reported once each", () => {
  const result = resolveTemplate("@include(nope) @include(nope) @include(other)", partials);
  assert.deepEqual(result.missing, ["nope", "other"]);
  assert.match(result.text, /@include\(nope\)/);
});
