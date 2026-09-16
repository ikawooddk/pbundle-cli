#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { collectPartials, resolveTemplate } from "./bundle.ts";
import type { PartialMap, ResolveResult } from "./bundle.ts";

const VERSION = "0.1.0";

const USAGE = [
  "pbundle - resolve prompt partials into one file",
  "",
  "Usage:",
  "  pbundle <template.md> [options]",
  "",
  "Options:",
  "  --partials <dir>   folder holding partial templates (default: partials)",
  "  --out <file>       write the bundle to a file instead of stdout",
  "  --allow-missing    keep unknown includes instead of failing",
  "  --max-depth <n>    nesting limit for includes (default: 8)",
  "  --list             print the partial names that were found",
  "  -h, --help         show this message",
  "  -v, --version      print the version",
].join("\n");

export interface CliOptions {
  input: string | null;
  partialsDir: string;
  out: string | null;
  allowMissing: boolean;
  maxDepth: number;
  list: boolean;
  help: boolean;
  version: boolean;
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    input: null,
    partialsDir: "partials",
    out: null,
    allowMissing: false,
    maxDepth: 8,
    list: false,
    help: false,
    version: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--partials" || arg === "--out" || arg === "--max-depth") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error(`missing value for ${arg}`);
      }
      index += 1;
      if (arg === "--partials") {
        options.partialsDir = value;
      } else if (arg === "--out") {
        options.out = value;
      } else {
        const depth = Number(value);
        if (!Number.isInteger(depth) || depth < 0) {
          throw new Error("--max-depth expects a whole number");
        }
        options.maxDepth = depth;
      }
      continue;
    }
    if (arg === "--allow-missing") {
      options.allowMissing = true;
      continue;
    }
    if (arg === "--list") {
      options.list = true;
      continue;
    }
    if (arg === "-h" || arg === "--help") {
      options.help = true;
      continue;
    }
    if (arg === "-v" || arg === "--version") {
      options.version = true;
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`unknown option: ${arg}`);
    }
    if (options.input !== null) {
      throw new Error(`unexpected argument: ${arg}`);
    }
    options.input = arg;
  }

  return options;
}

export function main(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(`pbundle: ${(error as Error).message}`);
    console.error("run pbundle --help for usage");
    return 2;
  }

  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  if (options.version) {
    console.log(`pbundle ${VERSION}`);
    return 0;
  }

  let partials: PartialMap;
  try {
    partials = collectPartials(resolve(options.partialsDir));
  } catch (error) {
    console.error(`pbundle: cannot read ${options.partialsDir}: ${(error as Error).message}`);
    return 1;
  }

  if (options.list) {
    for (const name of [...partials.keys()].sort()) {
      console.log(name);
    }
    return 0;
  }

  if (options.input === null) {
    console.error("pbundle: a template path is required");
    return 2;
  }

  let source: string;
  try {
    source = readFileSync(options.input, "utf8");
  } catch (error) {
    console.error(`pbundle: cannot read ${options.input}: ${(error as Error).message}`);
    return 1;
  }

  let result: ResolveResult;
  try {
    result = resolveTemplate(source, partials, { maxDepth: options.maxDepth });
  } catch (error) {
    console.error(`pbundle: ${(error as Error).message}`);
    return 1;
  }

  if (result.missing.length > 0 && !options.allowMissing) {
    console.error(`pbundle: unresolved partials: ${result.missing.join(", ")}`);
    return 1;
  }

  if (options.out !== null) {
    writeFileSync(options.out, result.text, "utf8");
  } else {
    process.stdout.write(result.text);
  }
  return 0;
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = main(process.argv.slice(2));
}
