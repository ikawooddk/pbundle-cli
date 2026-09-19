# pbundle-cli

Bundle prompt templates and their partials into one resolved file.

Every prompt I write shares the same preamble, the same tone rules and the
same output contract. pbundle-cli keeps those chunks in a `partials/` folder
and pastes them into a single document, so what you send to a model is one
self-contained prompt.

Source: https://github.com/ikawooddk/pbundle-cli

## Quick start

```sh
node --experimental-strip-types src/cli.ts prompts/main.md --partials prompts/partials
```

Given `prompts/main.md`:

```md
You are a release assistant.

@include(tone/concise)

@include(rules/json-only)
```

and a matching `prompts/partials/tone/concise.md`, the command prints the
expanded prompt on stdout. Pass `--out build/main.prompt.md` to save it instead.

## Options

| Flag | Default | What it does |
| --- | --- | --- |
| `--partials <dir>` | `partials` | Folder scanned for `*.md` partials |
| `--out <file>` | stdout | Write the bundle to a file |
| `--allow-missing` | off | Keep unknown includes instead of failing |
| `--max-depth <n>` | `8` | Limit how deep nested partials may go |
| `--list` | off | Print the partial names that were found |
| `-h`, `--help` | | Print usage |

Exit codes: `0` success, `1` unresolved partial or read error, `2` bad flags.

## How it works

An include looks like `@include(tone/concise)`. The name is the path of the
file inside the partials folder without the `.md` suffix, so nested folders
become slash separated names. Includes can appear inside partials too, and the
resolver keeps expanding until nothing is left.

Two guards keep this predictable:

- a partial that includes itself, directly or through another file, fails and
  prints the full include chain;
- nesting deeper than `--max-depth` fails instead of looping forever.

Missing partials are collected and reported together, so every typo shows up
in one run instead of one run per typo.

## Project layout

```text
src/bundle.ts   partial discovery and include expansion
src/cli.ts      flag parsing, file IO and exit codes
tests/          node:test coverage for both modules
```

## Development

```sh
node --experimental-strip-types --test tests/
node --experimental-strip-types --check src/cli.ts
```

The source is plain TypeScript with erasable syntax only: no enums, no
namespaces, no npm dependencies. Node 22 strips the types while loading.

## Limitations

- partials must be `.md` files;
- only includes are resolved, variables are left alone;
- output is written as-is, with no newline fixups.

## License

MIT. See [LICENSE](LICENSE).
