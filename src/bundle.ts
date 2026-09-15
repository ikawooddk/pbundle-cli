import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

export type PartialMap = Map<string, string>;

export interface ResolveOptions {
  maxDepth?: number;
}

export interface ResolveResult {
  text: string;
  missing: string[];
}

const DIRECTIVE = /@include\(\s*([A-Za-z0-9._/-]+)\s*\)/g;
const DEFAULT_DEPTH = 8;

export function collectPartials(root: string): PartialMap {
  const partials: PartialMap = new Map();
  walk(root, root, partials);
  return partials;
}

function walk(root: string, dir: string, out: PartialMap): void {
  const entries = readdirSync(dir, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(root, full, out);
      continue;
    }
    if (!entry.name.endsWith(".md")) {
      continue;
    }
    const key = relative(root, full).split(sep).join("/").slice(0, -3);
    out.set(key, readFileSync(full, "utf8"));
  }
}

export function resolveTemplate(source: string, partials: PartialMap, options: ResolveOptions = {}): ResolveResult {
  const maxDepth = options.maxDepth ?? DEFAULT_DEPTH;
  const missing = new Set<string>();

  const expand = (text: string, stack: string[]): string =>
    text.replace(DIRECTIVE, (directive: string, rawName: string) => {
      const name = rawName.trim();
      const body = partials.get(name);
      if (body === undefined) {
        missing.add(name);
        return directive;
      }
      if (stack.includes(name)) {
        throw new Error(`circular partial: ${[...stack, name].join(" -> ")}`);
      }
      if (stack.length >= maxDepth) {
        throw new Error(`partial nesting deeper than ${maxDepth}: ${[...stack, name].join(" -> ")}`);
      }
      return expand(body, [...stack, name]);
    });

  return { text: expand(source, []), missing: [...missing].sort() };
}
