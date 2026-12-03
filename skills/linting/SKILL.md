---
name: linting
description: 'Linters and formatters per stack: ESLint flat config (typescript-eslint, react-hooks, angular-eslint), Prettier, dotnet format + Roslyn analyzers + .editorconfig, clang-tidy + clang-format, ruff, shellcheck, markdownlint; pre-commit hooks and CI gating. Use when: "set up linting", "ESLint config", "Prettier", "dotnet format", "clang-tidy", "ruff", "shellcheck", "pre-commit hook", "lint fails in CI", "disable lint rule", "formatter".'
---

# Linting

Pick one linter + one formatter per stack, run them pre-commit and gate CI.

## Rules

- Formatter formats, linter finds bugs; never let them fight.
- Fix the cause; don't disable rules inline without a justification comment.
- New code: zero warnings. Legacy: baseline, then ratchet down.
- Config lives in repo; editors pick it up, CI enforces it.

```ts
// Bad
// eslint-disable-next-line
const data: any = res;
// Good
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- 3rd-party SDK has no types, tracked in #412
const data: any = res;
```

## JS / TS: ESLint Flat Config

```js
// eslint.config.mjs
import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

export default defineConfig(
  { ignores: ['dist/', 'coverage/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  prettier, // last: turns off formatting rules
);
```

- Angular: `ng add angular-eslint`; extend `angular.configs.tsRecommended` and `angular.configs.templateRecommended` (`*.html`).
- Prettier: formatting only; `eslint-config-prettier` disables conflicting rules. Don't run Prettier as an ESLint rule.
- Stack details: `typescript`, `react`, `angular`.

## .NET

- `.editorconfig` at repo root: style + analyzer severities (`dotnet_diagnostic.CA2007.severity = warning`).
- `Directory.Build.props`:

```xml
<PropertyGroup>
  <AnalysisLevel>latest-recommended</AnalysisLevel>
  <EnforceCodeStyleInBuild>true</EnforceCodeStyleInBuild>
  <TreatWarningsAsErrors Condition="'$(CI)' == 'true'">true</TreatWarningsAsErrors>
  <Nullable>enable</Nullable>
</PropertyGroup>
```

- Suppress with `[SuppressMessage(..., Justification = "...")]` or `#pragma warning disable XXXX // reason`, never blanket.
- Details: `csharp`, `dotnet`.

## C++

- `.clang-format` (e.g. `BasedOnStyle: Google`) + `.clang-tidy` (`Checks: 'bugprone-*,modernize-*,performance-*,readability-*'`, `WarningsAsErrors: '*'`).
- Generate `compile_commands.json` (`-DCMAKE_EXPORT_COMPILE_COMMANDS=ON`) for clang-tidy.
- `// NOLINT(check-name): reason` only with reason. Details: `cpp`.

## Python, Shell, Markdown

- Python: `ruff` for lint + format (replaces flake8/isort/black). Config in `pyproject.toml` `[tool.ruff]`.
- Shell: `shellcheck` all `*.sh`; `# shellcheck disable=SC2086 # reason`.
- Markdown: `markdownlint-cli2` with `.markdownlint.jsonc`.

## Commands

| Stack | Check | Fix |
|---|---|---|
| TS/JS | `npx eslint .` | `npx eslint . --fix` |
| Format (web) | `npx prettier --check .` | `npx prettier --write .` |
| .NET | `dotnet format --verify-no-changes` | `dotnet format` |
| .NET analyzers | `dotnet build -warnaserror` | fix code |
| C++ format | `clang-format --dry-run --Werror src/*.cpp` | `clang-format -i src/*.cpp` |
| C++ lint | `clang-tidy -p build src/*.cpp` | `clang-tidy -p build --fix src/*.cpp` |
| Python | `ruff check . && ruff format --check .` | `ruff check --fix . && ruff format .` |
| Shell | `shellcheck scripts/*.sh` | fix code |
| Markdown | `npx markdownlint-cli2 "**/*.md"` | `npx markdownlint-cli2 --fix "**/*.md"` |

## Pre-Commit Hooks

- JS repos: husky + lint-staged (staged files only, fast).

```json
"lint-staged": {
  "*.{ts,tsx,js}": ["eslint --fix", "prettier --write"],
  "*.{json,md,css,html}": "prettier --write"
}
```

- Polyglot repos: `pre-commit` framework (`.pre-commit-config.yaml`) with ruff, shellcheck, clang-format, markdownlint hooks.
- Hooks are convenience; CI is the gate (hooks can be skipped).

## CI Gating

- Separate fast lint job, runs before tests.
- Fail on any lint error and any new warning (`--max-warnings 0`, `-warnaserror`, `--verify-no-changes`).
- Pin tool versions (lockfile, `dotnet-tools.json`, `pre-commit` revs).
- Legacy debt: baseline file + ratchet; never raise the limit.

## Checklist

- [ ] One linter + one formatter per stack, configs in repo
- [ ] Formatter conflicts disabled (`eslint-config-prettier`)
- [ ] `.editorconfig` present; .NET analyzers enabled
- [ ] Warnings as errors in CI
- [ ] Pre-commit hook runs on staged files
- [ ] CI lint job fails on errors and new warnings
- [ ] Every inline disable names the rule + reason
- [ ] Tool versions pinned
