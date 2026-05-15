# `scaffolding-expo-rn-app` Skill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a reusable Claude Code skill that scaffolds Expo + RN + TS + NativeWind + Zustand projects matching the `lingxi-chat/mobile` architecture, with selectable local-first SQLite or backend-API data layer.

**Architecture:** Multi-skill repo. The skill consists of `SKILL.md` (frontmatter + architecture digest), a single-file `scaffold.mjs` Node script with inlined string templates, and a `node --test`-based install/CLI test suite. Top-level `README.md` documents installation. Generated projects layer the architecture on top of `npx create-expo-app --template blank-typescript`. Red-green TDD covers ONLY skill installability and CLI surface — template content fidelity is not test-gated.

**Tech Stack:** Node 18+ built-ins only (`node:test`, `node:assert`, `node:fs/promises`, `node:path`, `node:child_process`). No package.json, no npm deps for the skill itself.

**Repo root:** `/Users/wangdong/Documents/git_ws/skills`

**Reference spec:** `docs/superpowers/specs/2026-05-15-scaffolding-expo-rn-app-skill-design.md`

**Source project (ground truth for templates):** `/Users/wangdong/Documents/git_ws/lingxi-chat/mobile`

---

## File Map

| Path | Responsibility | Created In |
|---|---|---|
| `skills/scaffolding-expo-rn-app/test/install.test.mjs` | 7 install/CLI tests | Task 1 |
| `skills/scaffolding-expo-rn-app/SKILL.md` | Frontmatter + skill body | Task 2 |
| `skills/scaffolding-expo-rn-app/scaffold.mjs` | CLI + arg parsing + dry-run plan + template writes | Tasks 3, 4, 5, 6, 7, 8 |
| `skills/scaffolding-expo-rn-app/docs/architecture.md` | Long-form architecture notes | Task 9 |
| `README.md` (repo root) | Skill index + install methods + dev workflow | Task 9 |

`scaffold.mjs` is split across tasks 3–8 by responsibility, all in one file. Each task appends/modifies a clearly-bounded section.

---

## Task 1: Write failing tests (RED)

**Files:**
- Create: `skills/scaffolding-expo-rn-app/test/install.test.mjs`

- [ ] **Step 1: Create the test file**

```javascript
// skills/scaffolding-expo-rn-app/test/install.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const SKILL_DIR = resolve(dirname(__filename), '..');
const SKILL_MD = join(SKILL_DIR, 'SKILL.md');
const SCAFFOLD = join(SKILL_DIR, 'scaffold.mjs');

function runScaffold(args, opts = {}) {
  return spawnSync(process.execPath, [SCAFFOLD, ...args], {
    encoding: 'utf8',
    timeout: 10_000,
    ...opts,
  });
}

function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  const raw = m[1];
  const obj = {};
  let currentKey = null;
  for (const line of raw.split('\n')) {
    const kv = line.match(/^([a-zA-Z_-]+):\s*(.*)$/);
    if (kv) {
      currentKey = kv[1];
      obj[currentKey] = kv[2];
    } else if (currentKey && /^\s+/.test(line)) {
      obj[currentKey] = (obj[currentKey] + ' ' + line.trim()).trim();
    }
  }
  return { raw, fields: obj, total: m[0] };
}

test('1. SKILL.md frontmatter is valid', async () => {
  assert.ok(existsSync(SKILL_MD), 'SKILL.md must exist');
  const text = await readFile(SKILL_MD, 'utf8');
  const fm = parseFrontmatter(text);
  assert.ok(fm, 'must have YAML frontmatter delimited by ---');
  assert.ok(fm.total.length <= 1024, `frontmatter must be <= 1024 chars (got ${fm.total.length})`);
  assert.ok(fm.fields.name, 'must declare name');
  assert.ok(fm.fields.description, 'must declare description');
  assert.match(fm.fields.name, /^[a-z0-9-]+$/, 'name must be kebab-case letters/digits/hyphens only');
  assert.equal(fm.fields.name, 'scaffolding-expo-rn-app');
});

test('2. description starts with "Use when"', async () => {
  const text = await readFile(SKILL_MD, 'utf8');
  const fm = parseFrontmatter(text);
  assert.ok(fm.fields.description.startsWith('Use when'),
    `description must start with "Use when" (got: ${fm.fields.description.slice(0, 30)}...)`);
});

test('3. scaffold.mjs is syntactically valid', () => {
  assert.ok(existsSync(SCAFFOLD), 'scaffold.mjs must exist');
  const res = spawnSync(process.execPath, ['--check', SCAFFOLD], { encoding: 'utf8' });
  assert.equal(res.status, 0, `node --check failed: ${res.stderr}`);
});

test('4. --help works', () => {
  const res = runScaffold(['--help']);
  assert.equal(res.status, 0, `--help should exit 0 (got ${res.status}, stderr=${res.stderr})`);
  assert.ok(res.stdout.length > 0, 'stdout must be non-empty');
  assert.match(res.stdout, /--name/, 'help text should mention --name');
  assert.match(res.stdout, /--mode/, 'help text should mention --mode');
});

test('5. missing required args exit non-zero', () => {
  const r1 = runScaffold([]);
  assert.notEqual(r1.status, 0, 'no args must fail');
  assert.ok(r1.stderr.length > 0, 'must write to stderr when failing');

  const r2 = runScaffold(['--name', 'demo']);
  assert.notEqual(r2.status, 0, 'missing --mode must fail');

  const r3 = runScaffold(['--mode', 'local-first']);
  assert.notEqual(r3.status, 0, 'missing --name must fail');
});

test('6. dry-run / local-first plan includes db, excludes api', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'scaffold-test-'));
  try {
    const res = runScaffold(['--dry-run', '--name', 'demo', '--mode', 'local-first', '--target', tmp]);
    assert.equal(res.status, 0, `dry-run should exit 0, stderr=${res.stderr}`);
    assert.match(res.stdout, /src\/shared\/db\/index\.ts/, 'plan must list db/index.ts');
    assert.doesNotMatch(res.stdout, /src\/shared\/api\/client\.ts/, 'plan must NOT list api/client.ts');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('7. dry-run / backend-api plan includes api, excludes db', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'scaffold-test-'));
  try {
    const res = runScaffold(['--dry-run', '--name', 'demo', '--mode', 'backend-api', '--target', tmp]);
    assert.equal(res.status, 0, `dry-run should exit 0, stderr=${res.stderr}`);
    assert.match(res.stdout, /src\/shared\/api\/client\.ts/, 'plan must list api/client.ts');
    assert.doesNotMatch(res.stdout, /src\/shared\/db\/index\.ts/, 'plan must NOT list db/index.ts');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
```

- [ ] **Step 2: Run tests, confirm all 7 fail**

Run: `node --test skills/scaffolding-expo-rn-app/test/install.test.mjs`

Expected: 7 tests fail. Tests 1–2 fail because `SKILL.md` does not exist; tests 3–7 fail because `scaffold.mjs` does not exist.

This is the RED phase — do NOT proceed until you see all 7 fail.

- [ ] **Step 3: Do NOT commit yet** (single end-of-plan commit per spec §10).

---

## Task 2: Make tests 1–2 pass (write SKILL.md)

**Files:**
- Create: `skills/scaffolding-expo-rn-app/SKILL.md`

- [ ] **Step 1: Write SKILL.md**

```markdown
---
name: scaffolding-expo-rn-app
description: Use when starting a new React Native app with Expo, TypeScript, NativeWind, and the pages/shared layered architecture — runs a scaffold script that generates the project skeleton with either local-first SQLite or backend-API data layer.
---

# scaffolding-expo-rn-app

## Overview

Generates a fresh Expo + React Native + TypeScript project that already obeys an opinionated architecture: NativeWind v4 styling with design tokens, Zustand stores, expo-router file routing, `pages/` + `shared/` layering, and your choice of `local-first` (expo-sqlite + repositories) or `backend-api` (`apiFetch` + sessionId) data layer.

## When to Use

- You're starting a **brand-new** React Native app and want the lingxi-chat-style architecture from minute one.
- You want to bake hard conventions (NativeWind only, `apiFetch`-only HTTP, page isolation) into the project's `CLAUDE.md` before any feature work begins.

**Do NOT use for:** adding features to an existing app, migrating an existing RN app, or building a non-RN project.

## Quick Start

```bash
node <path-to-skill>/scaffold.mjs --name my-app --mode local-first
```

Replace `<path-to-skill>` with the absolute path to this skill's directory (or symlink it under `~/.claude/skills/` first).

## Mode Selection

| | `local-first` | `backend-api` |
|---|---|---|
| Data layer | `expo-sqlite` + `src/shared/db/repositories/*` | `apiFetch` + `src/shared/api/*` |
| Extra deps | `expo-sqlite` | `react-native-url-polyfill` |
| Auth state | password hash stored locally | session id in `expo-secure-store` |
| Typical use | offline-first apps, LLM clients calling external APIs directly | apps with a NestJS/Express/etc. backend |

## Generated Architecture Constraints

These are written into the generated `CLAUDE.md` so Claude follows them automatically:

- **Directory:** `app/` files only re-export from `src/pages/<name>/`. Business code lives under `src/pages/<name>/{index.tsx, api.ts?, hooks/, components/, services/}`. Cross-page code goes to `src/shared/*`. Pages MUST NOT import other pages.
- **Styling:** NativeWind v4 `className` only. `StyleSheet.create` forbidden (shadows excepted). All colors/radii/font sizes must come from tokens in `src/shared/theme/tokens.ts` (mapped through `tailwind.config.js`).
- **Data access (mode-specific):**
  - `backend-api`: all HTTP via `src/shared/api/client.ts::apiFetch`. Direct `fetch` forbidden. 401 handled globally via `authBus` + `SessionExpiredModalHost`.
  - `local-first`: all data goes through `src/shared/db/repositories/*`. Calling the network is allowed only when talking to third-party LLM providers, never to a project backend.
- **State:** one Zustand store per feature. No root store.
- **Default exports:** allowed only in `app/**` and `src/pages/<name>/index.tsx` (expo-router requirement). Everywhere else uses named exports.

## Design Tokens (Reference)

| Group | Keys | Values |
|---|---|---|
| `color.brand` | 50,100,200,400,500,600,700 | `#EEF2FF`,`#DDE6FF`,`#BCCCFF`,`#6E8BFF`,`#4D6BFE`,`#3D5BE8`,`#2F47BE` |
| `color.ink` | 50..900 | `#F8FAFC`,`#F1F5F9`,`#E2E8F0`,`#CBD5E1`,`#94A3B8`,`#475569`,`#1F2937`,`#0F172A` |
| `color.bg` | base,subtle,elevated | `#FFFFFF`,`#F7F8FA`,`#FFFFFF` |
| `color.{success,warning,danger}` | — | `#10B981`,`#F59E0B`,`#EF4444` |
| `radius` | sm,md,lg,xl,pill | `6,10,14,20,9999` |
| `font.size` | xs,sm,base,md,lg,xl,2xl | `11,13,15,16,18,22,28` |

## Common Mistakes

- Forgetting `--mode` → script exits non-zero with a usage error.
- Target directory exists → use `--force` or pick a fresh path.
- Network failure during `npx create-expo-app` → re-run after fixing network; the script does not partially-resume.

## Verification

After scaffold completes:

```bash
cd <target>
npm install
npx tsc --noEmit    # should be clean
npm start            # should open Metro
```
```

- [ ] **Step 2: Run tests**

Run: `node --test skills/scaffolding-expo-rn-app/test/install.test.mjs`

Expected: Tests 1 and 2 PASS. Tests 3–7 still FAIL (scaffold.mjs missing).

---

## Task 3: Make tests 3–5 pass (scaffold.mjs CLI shell)

**Files:**
- Create: `skills/scaffolding-expo-rn-app/scaffold.mjs`

- [ ] **Step 1: Write scaffold.mjs CLI shell**

```javascript
#!/usr/bin/env node
// skills/scaffolding-expo-rn-app/scaffold.mjs
import { argv, exit, stderr, stdout } from 'node:process';

const HELP = `Usage: node scaffold.mjs --name <app-name> --mode <local-first|backend-api>
                          [--target <dir>] [--dry-run] [--force] [-h|--help]

Scaffolds a new Expo + React Native + TypeScript project with NativeWind,
Zustand, expo-router and the lingxi-chat layered architecture.

Required:
  --name <name>        App name. Must match ^[a-z][a-z0-9-]*$. Used for expo.name,
                       slug, package.json name, and the default --target dir.
  --mode <mode>        One of: local-first | backend-api.
                         local-first: expo-sqlite + repository pattern.
                         backend-api: apiFetch + sessionId.

Optional:
  --target <dir>       Output directory. Defaults to ./<name>.
  --dry-run            Print the planned file list (one path per line, sorted)
                       and exit 0 without running create-expo-app or writing files.
  --force              Overwrite existing target directory contents.
  -h, --help           Show this message and exit 0.

Examples:
  node scaffold.mjs --name todo-local --mode local-first
  node scaffold.mjs --name notes --mode backend-api --target ./apps/notes
`;

function parseArgs(args) {
  const out = { dryRun: false, force: false };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-h' || a === '--help') return { help: true };
    if (a === '--dry-run') { out.dryRun = true; continue; }
    if (a === '--force') { out.force = true; continue; }
    if (a === '--name') { out.name = args[++i]; continue; }
    if (a === '--mode') { out.mode = args[++i]; continue; }
    if (a === '--target') { out.target = args[++i]; continue; }
    return { error: `Unknown argument: ${a}` };
  }
  return out;
}

function validate(opts) {
  const errs = [];
  if (!opts.name) errs.push('Missing required --name');
  else if (!/^[a-z][a-z0-9-]*$/.test(opts.name)) errs.push(`Invalid --name "${opts.name}" (must match ^[a-z][a-z0-9-]*$)`);
  if (!opts.mode) errs.push('Missing required --mode');
  else if (opts.mode !== 'local-first' && opts.mode !== 'backend-api') errs.push(`Invalid --mode "${opts.mode}" (must be local-first or backend-api)`);
  return errs;
}

function main() {
  const args = argv.slice(2);
  const parsed = parseArgs(args);
  if (parsed.help) { stdout.write(HELP); exit(0); }
  if (parsed.error) { stderr.write(parsed.error + '\n\n' + HELP); exit(1); }
  const errs = validate(parsed);
  if (errs.length) { stderr.write(errs.join('\n') + '\n\n' + HELP); exit(1); }

  // dry-run + write phases land in later tasks.
  stderr.write('not yet implemented\n');
  exit(99);
}

main();
```

- [ ] **Step 2: Run tests**

Run: `node --test skills/scaffolding-expo-rn-app/test/install.test.mjs`

Expected: Tests 1–5 PASS. Tests 6–7 FAIL (dry-run exits 99 with "not yet implemented" on stderr, not 0).

---

## Task 4: Make tests 6–7 pass (dry-run file plan)

**Files:**
- Modify: `skills/scaffolding-expo-rn-app/scaffold.mjs` (replace the dry-run TODO block)

- [ ] **Step 1: Append plan-generation helpers and rewire `main`**

Replace the body of `main()` after validation with the block below, and add the `planFiles` helper above `main`:

```javascript
function planFiles(mode) {
  const common = [
    '.gitignore',
    'CLAUDE.md',
    'README.md',
    'app.json',
    'app/(tabs)/_layout.tsx',
    'app/(tabs)/home.tsx',
    'app/_layout.tsx',
    'app/index.tsx',
    'app/login.tsx',
    'app/register.tsx',
    'babel.config.js',
    'index.ts',
    'metro.config.js',
    'nativewind-env.d.ts',
    'package.json',
    'src/global.css',
    'src/pages/home/index.tsx',
    'src/pages/login/index.tsx',
    'src/pages/register/index.tsx',
    'src/shared/auth/AuthGate.tsx',
    'src/shared/auth/SessionExpiredModalHost.tsx',
    'src/shared/auth/api.ts',
    'src/shared/auth/authBus.ts',
    'src/shared/auth/authStore.ts',
    'src/shared/auth/sessionStorage.ts',
    'src/shared/stores/.gitkeep',
    'src/shared/theme/tokens.ts',
    'src/shared/types/.gitkeep',
    'src/shared/ui/Button.tsx',
    'src/shared/ui/ConfirmModal.tsx',
    'src/shared/ui/PressableEffect.tsx',
    'src/shared/ui/TextField.tsx',
    'src/shared/utils/text.ts',
    'src/shared/utils/time.ts',
    'tailwind.config.js',
    'tsconfig.json',
  ];
  const localFirst = [
    'src/shared/db/ids.ts',
    'src/shared/db/index.ts',
    'src/shared/db/migrations.ts',
    'src/shared/db/repositories/userRepository.ts',
    'src/shared/db/transaction.ts',
    'src/shared/local-services/localAuthService.ts',
  ];
  const backendApi = [
    'src/shared/api/client.ts',
    'src/shared/api/config.ts',
    'src/shared/api/errors.ts',
  ];
  const extra = mode === 'local-first' ? localFirst : backendApi;
  return [...common, ...extra].sort();
}

// In main(), replace the "not yet implemented" branch:
function main() {
  const args = argv.slice(2);
  const parsed = parseArgs(args);
  if (parsed.help) { stdout.write(HELP); exit(0); }
  if (parsed.error) { stderr.write(parsed.error + '\n\n' + HELP); exit(1); }
  const errs = validate(parsed);
  if (errs.length) { stderr.write(errs.join('\n') + '\n\n' + HELP); exit(1); }

  const plan = planFiles(parsed.mode);

  if (parsed.dryRun) {
    stdout.write(plan.join('\n') + '\n');
    exit(0);
  }

  // Full write phase lands in tasks 5–8.
  stderr.write('full scaffold not yet implemented (use --dry-run)\n');
  exit(99);
}
```

- [ ] **Step 2: Run tests**

Run: `node --test skills/scaffolding-expo-rn-app/test/install.test.mjs`

Expected: All 7 tests PASS. This is GREEN.

- [ ] **Step 3: Sanity check the file plans manually**

```bash
node skills/scaffolding-expo-rn-app/scaffold.mjs --dry-run --name demo --mode local-first --target /tmp/out
node skills/scaffolding-expo-rn-app/scaffold.mjs --dry-run --name demo --mode backend-api --target /tmp/out
```

Expected: Both print a sorted file list. `local-first` includes `src/shared/db/...`, excludes `src/shared/api/...`. `backend-api` is the reverse.

---

## Task 5: REFACTOR — add file-writing scaffolding (no template content yet)

**Files:**
- Modify: `skills/scaffolding-expo-rn-app/scaffold.mjs`

Goal: build the directory-walking + writing machinery so later tasks only need to plug template strings into a single `TEMPLATES` map.

- [ ] **Step 1: Add `mkdir -p` + `writeFile` helpers and a `TEMPLATES` map placeholder above `main`**

```javascript
import { mkdir, writeFile, rm, access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const TEMPLATES = {
  // Filled in by tasks 6–8. Keys are paths relative to <target>.
  // Values are either:
  //   - a string (literal file content), OR
  //   - a function (opts) => string for mode/name-aware content.
};

async function pathExists(p) {
  try { await access(p); return true; } catch { return false; }
}

async function writeProject(targetAbs, opts) {
  const plan = planFiles(opts.mode);
  for (const rel of plan) {
    const tpl = TEMPLATES[rel];
    if (tpl === undefined) {
      throw new Error(`Missing template for ${rel}`);
    }
    const body = typeof tpl === 'function' ? tpl(opts) : tpl;
    const dest = join(targetAbs, rel);
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, body, 'utf8');
  }
}
```

- [ ] **Step 2: Wire up the post-validation write path in `main`**

Replace the "full scaffold not yet implemented" branch with:

```javascript
  const targetAbs = resolve(parsed.target || `./${parsed.name}`);
  if (await pathExists(targetAbs) && !parsed.force) {
    stderr.write(`Target ${targetAbs} already exists. Use --force to overwrite.\n`);
    exit(2);
  }

  // 1. create-expo-app
  const cea = spawnSync('npx', [
    'create-expo-app@latest', targetAbs,
    '--template', 'blank-typescript',
    '--no-install',
  ], { stdio: 'inherit' });
  if (cea.status !== 0) {
    stderr.write('create-expo-app failed\n');
    exit(3);
  }

  // 2. Remove the stock files we're going to replace
  for (const stale of ['App.tsx', 'tsconfig.json', 'app.json', 'index.ts']) {
    await rm(join(targetAbs, stale), { force: true });
  }

  // 3. Overlay our architecture
  await writeProject(targetAbs, parsed);

  stdout.write(`\nDone. Next:\n  cd ${parsed.target || parsed.name}\n  npm install\n  npm start\n`);
  exit(0);
```

Also: convert `main` to `async function main()` and `main()` → `main().catch(e => { stderr.write(String(e) + '\n'); exit(1); })`.

- [ ] **Step 3: Run tests**

Run: `node --test skills/scaffolding-expo-rn-app/test/install.test.mjs`

Expected: All 7 tests still PASS. The new code paths are not exercised by tests (no real `npx create-expo-app` invocation), but dry-run is unaffected.

- [ ] **Step 4: Manually confirm dry-run is still clean**

```bash
node skills/scaffolding-expo-rn-app/scaffold.mjs --dry-run --name demo --mode local-first --target /tmp/out
node skills/scaffolding-expo-rn-app/scaffold.mjs --dry-run --name demo --mode backend-api --target /tmp/out
```

Expected: file lists as before, exit 0.

---

## Task 6: REFACTOR — populate `TEMPLATES` for configs + index + global.css

**Files:**
- Modify: `skills/scaffolding-expo-rn-app/scaffold.mjs` (extend `TEMPLATES` map)

Use the source project's actual file contents as the ground truth. Where they reference `lingxi`, swap to the app name; where they hardcode URLs, parameterize via env.

**Reference paths in source project** (read these and copy literal content, with the substitutions noted):

| Generated file | Source path | Substitutions |
|---|---|---|
| `package.json` | `mobile/package.json` | Replace `"name": "mobile"` with `${opts.name}`. Conditionally drop `expo-sqlite` (api mode) or keep it (local-first). Drop `react-native-sse`, `react-native-markdown-display`, `expo-clipboard`, `expo-speech`, `expo-audio`, `expo-sharing`, `expo-file-system`, `@expo/vector-icons` is KEPT, `expo-router`, `expo-secure-store`, `expo-linking`, `expo-constants`, `expo-status-bar` KEPT. For backend-api, ADD `react-native-url-polyfill`. Strip the `build:apk` script. |
| `babel.config.js` | `mobile/babel.config.js` | verbatim |
| `metro.config.js` | `mobile/metro.config.js` | verbatim |
| `tailwind.config.js` | `mobile/tailwind.config.js` | verbatim |
| `tsconfig.json` | `mobile/tsconfig.json` | verbatim |
| `nativewind-env.d.ts` | `mobile/nativewind-env.d.ts` | verbatim |
| `src/global.css` | `mobile/src/global.css` | verbatim |
| `index.ts` | `mobile/index.ts` | verbatim |
| `app.json` | `mobile/app.json` | Replace `"name": "mobile"`, `"slug": "mobile"`, `"scheme"`, `bundleIdentifier`, `package` with values derived from `opts.name`. Drop `expo-audio` plugin entry if not needed (drop in this scaffold). Keep `expo-router` + `expo-secure-store` plugins. |
| `.gitignore` | `mobile/.gitignore` | verbatim |

- [ ] **Step 1: Read each source file and assemble template strings**

For each row in the table, open the source file and either:
- For verbatim copies: paste the content as a `\`\`` template literal value in `TEMPLATES`.
- For parameterized files: wrap as `(opts) => \`...${opts.name}...\``.

Example pattern for `package.json`:

```javascript
TEMPLATES['package.json'] = (opts) => {
  const deps = {
    "@expo/vector-icons": "^15.0.3",
    "@react-native-async-storage/async-storage": "2.2.0",
    "expo": "~54.0.33",
    "expo-constants": "~18.0.13",
    "expo-linking": "~8.0.11",
    "expo-router": "~6.0.23",
    "expo-secure-store": "~15.0.8",
    "expo-status-bar": "~3.0.9",
    "nativewind": "^4.2.3",
    "react": "19.1.0",
    "react-native": "0.81.5",
    "react-native-gesture-handler": "~2.28.0",
    "react-native-reanimated": "4.3.0",
    "react-native-safe-area-context": "~5.6.0",
    "react-native-screens": "~4.16.0",
    "react-native-worklets": "0.8.0",
    "zustand": "^5.0.12",
  };
  if (opts.mode === 'local-first') deps['expo-sqlite'] = "~16.0.10";
  if (opts.mode === 'backend-api') deps['react-native-url-polyfill'] = "^3.0.0";
  const pkg = {
    name: opts.name,
    version: "1.0.0",
    main: "expo-router/entry",
    scripts: {
      start: "expo start",
      android: "expo run:android",
      ios: "expo run:ios",
      web: "expo start --web",
    },
    dependencies: deps,
    devDependencies: {
      "@types/react": "~19.1.0",
      "babel-preset-expo": "^55.0.18",
      "prettier-plugin-tailwindcss": "^0.6.14",
      "tailwindcss": "^3.4.19",
      "typescript": "~5.9.2",
    },
    private: true,
  };
  return JSON.stringify(pkg, null, 2) + '\n';
};
```

Example for `app.json`:

```javascript
TEMPLATES['app.json'] = (opts) => JSON.stringify({
  expo: {
    name: opts.name,
    slug: opts.name,
    scheme: opts.name,
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    splash: { image: "./assets/splash-icon.png", resizeMode: "contain", backgroundColor: "#ffffff" },
    ios: { supportsTablet: true, bundleIdentifier: `com.example.${opts.name.replace(/-/g, '')}` },
    android: {
      adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#ffffff" },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
      package: `com.example.${opts.name.replace(/-/g, '')}`,
    },
    web: { favicon: "./assets/favicon.png" },
    plugins: ["expo-router", "expo-secure-store"],
  },
}, null, 2) + '\n';
```

For the other verbatim configs, copy the source file contents directly.

- [ ] **Step 2: Run tests**

Run: `node --test skills/scaffolding-expo-rn-app/test/install.test.mjs`

Expected: All 7 tests still PASS.

---

## Task 7: REFACTOR — populate `TEMPLATES` for `src/shared/*` (theme, ui, auth, utils, stores/.gitkeep, types/.gitkeep)

**Files:**
- Modify: `skills/scaffolding-expo-rn-app/scaffold.mjs`

**Reference paths in source project:**

| Generated file | Source path | Substitutions |
|---|---|---|
| `src/shared/theme/tokens.ts` | `mobile/src/shared/theme/tokens.ts` | verbatim |
| `src/shared/ui/Button.tsx` | `mobile/src/shared/ui/Button.tsx` | verbatim |
| `src/shared/ui/TextField.tsx` | `mobile/src/shared/ui/TextField.tsx` | verbatim |
| `src/shared/ui/PressableEffect.tsx` | `mobile/src/shared/ui/PressableEffect.tsx` | verbatim |
| `src/shared/ui/ConfirmModal.tsx` | `mobile/src/shared/ui/ConfirmModal.tsx` | verbatim |
| `src/shared/auth/authStore.ts` | `mobile/src/shared/auth/authStore.ts` | verbatim |
| `src/shared/auth/authBus.ts` | `mobile/src/shared/auth/authBus.ts` | verbatim |
| `src/shared/auth/sessionStorage.ts` | `mobile/src/shared/auth/sessionStorage.ts` | Replace key `'lingxi.sessionId'` with `\`${opts.name}.sessionId\``. |
| `src/shared/auth/AuthGate.tsx` | `mobile/src/shared/auth/AuthGate.tsx` | **Mode-aware**: local-first uses the source body (opens DB + getCurrentUser). backend-api replaces with a simpler version that reads `sessionStorage.get()` → calls `/auth/me` via `apiFetch` or marks anon. Strip imports of feature-specific stores (`useBindingsStore`, `useLocalModelsStore`, `usePinnedConversationsStore`) — those don't exist in the scaffold. |
| `src/shared/auth/SessionExpiredModalHost.tsx` | `mobile/src/shared/auth/SessionExpiredModalHost.tsx` | Replace `useBindingsStore.getState().reset()` / `useConversationsStore...` / `useMessageStore...` block with a minimal `useAuthStore.getState().clear()` + `router.replace('/login')`. |
| `src/shared/auth/api.ts` | `mobile/src/shared/auth/api.ts` | **Mode-aware**: local-first re-exports from `localAuthService` (verbatim from source). backend-api calls `apiFetch('/user/login', { method: 'POST', body, skipAuthInterceptor: true })` etc. |
| `src/shared/utils/text.ts` | `mobile/src/shared/utils/text.ts` | verbatim |
| `src/shared/utils/time.ts` | `mobile/src/shared/utils/time.ts` | verbatim |
| `src/shared/stores/.gitkeep` | n/a | empty string |
| `src/shared/types/.gitkeep` | n/a | empty string |

- [ ] **Step 1: Add template entries**

For each verbatim entry, embed the source file content as a template literal. For mode-aware files (`AuthGate.tsx`, `api.ts`), write two literal variants and a function that picks one.

Example mode-aware pattern:

```javascript
const AUTH_GATE_LOCAL = `import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useAuthStore } from './authStore';
import { getCurrentUser } from '@/shared/local-services/localAuthService';
import { openDatabase } from '@/shared/db';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const setStatus = useAuthStore((s) => s.setStatus);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try { await openDatabase(); }
      catch { if (!cancelled) setStatus('anon'); return; }
      if (cancelled) return;
      const user = await getCurrentUser();
      if (cancelled) return;
      if (user) useAuthStore.setState({ user, status: 'authed' });
      else setStatus('anon');
    })();
    return () => { cancelled = true; };
  }, [setStatus]);

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-bg-base">
        <ActivityIndicator color="#4D6BFE" />
      </View>
    );
  }
  return <>{children}</>;
}
`;

const AUTH_GATE_API = `import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useAuthStore } from './authStore';
import { sessionStorage } from './sessionStorage';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const setStatus = useAuthStore((s) => s.setStatus);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sid = await sessionStorage.get();
      if (cancelled) return;
      if (sid) useAuthStore.setState({ status: 'authed' });
      else setStatus('anon');
    })();
    return () => { cancelled = true; };
  }, [setStatus]);

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-bg-base">
        <ActivityIndicator color="#4D6BFE" />
      </View>
    );
  }
  return <>{children}</>;
}
`;

TEMPLATES['src/shared/auth/AuthGate.tsx'] = (opts) =>
  opts.mode === 'local-first' ? AUTH_GATE_LOCAL : AUTH_GATE_API;
```

The `authStore` user object is also mode-independent — keep the source verbatim.

- [ ] **Step 2: Run tests**

Run: `node --test skills/scaffolding-expo-rn-app/test/install.test.mjs`

Expected: All 7 tests still PASS.

---

## Task 8: REFACTOR — populate `TEMPLATES` for `app/`, `src/pages/`, mode-specific data layer, and `CLAUDE.md`/`README.md`

**Files:**
- Modify: `skills/scaffolding-expo-rn-app/scaffold.mjs`

### 8a. `app/` routes

Reference paths:

| Generated file | Source path | Substitutions |
|---|---|---|
| `app/_layout.tsx` | `mobile/app/_layout.tsx` | Verbatim (no chat-room route — drop that `<Stack.Screen name="chat-room/[id]">` line). |
| `app/index.tsx` | `mobile/app/index.tsx` | Replace `/(tabs)/chat` → `/(tabs)/home`. |
| `app/login.tsx` | `mobile/app/login.tsx` | verbatim |
| `app/register.tsx` | `mobile/app/register.tsx` (check actual content) | verbatim. If source isn't present, write: `export { RegisterScreen as default } from '@/pages/register';` |
| `app/(tabs)/_layout.tsx` | `mobile/app/(tabs)/_layout.tsx` | Strip `models` and `profile` tab screens (keep only `home`). Rename `chat` to `home` and change icon to `home-outline`. |
| `app/(tabs)/home.tsx` | n/a | `export { HomeScreen as default } from '@/pages/home';` |

### 8b. `src/pages/`

| Generated file | Source path | Substitutions |
|---|---|---|
| `src/pages/login/index.tsx` | `mobile/src/pages/login/index.tsx` | After successful login, redirect to `/(tabs)/home`. Replace the "灵" branding glyph with `opts.name[0].toUpperCase()` and the title with `opts.name`. |
| `src/pages/register/index.tsx` | minimal | A simple form mirroring login (email/password) that calls `register({...})` from `@/shared/auth/api` then redirects to `/(tabs)/home`. ~50 lines, same UI primitives. |
| `src/pages/home/index.tsx` | minimal | A `SafeAreaView` containing a centered `Text` saying `Welcome, ${name}` and a logout `Button`. Logout: local-first calls `logout()` from `@/shared/auth/api`; api mode calls `sessionStorage.clear()`. Then `router.replace('/login')`. |

### 8c. Mode-specific data layer

If `opts.mode === 'local-first'`:

| Generated file | Source path | Substitutions |
|---|---|---|
| `src/shared/db/ids.ts` | `mobile/src/shared/db/ids.ts` | verbatim |
| `src/shared/db/transaction.ts` | `mobile/src/shared/db/transaction.ts` | verbatim |
| `src/shared/db/index.ts` | `mobile/src/shared/db/index.ts` | Replace `'lingxi.db'` with `\`${opts.name}.db\``. |
| `src/shared/db/migrations.ts` | minimal | Migration v1 with ONLY `schema_migrations`, `users`, `app_settings` tables (strip conversations/messages/model_bindings/etc. — those are app-feature concerns, not scaffold concerns). |
| `src/shared/db/repositories/userRepository.ts` | minimal | Skeletal CRUD: `createUser`, `findUserByEmail`, `findUserById`, `updateUserProfile`, `updateUserPassword`. Mirror source signatures. |
| `src/shared/local-services/localAuthService.ts` | `mobile/src/shared/local-services/localAuthService.ts` | Strip the `markAbandonedStreaming` import + call (no messages table in scaffold). Keep the rest verbatim. |

If `opts.mode === 'backend-api'`:

| Generated file | Source path | Substitutions |
|---|---|---|
| `src/shared/api/client.ts` | `mobile/src/shared/api/client.ts` | verbatim |
| `src/shared/api/config.ts` | `mobile/src/shared/api/config.ts` | Replace hardcoded Vercel URL with `\`process.env.EXPO_PUBLIC_API_BASE ?? 'http://localhost:3001'\``. |
| `src/shared/api/errors.ts` | `mobile/src/shared/api/errors.ts` | verbatim |

### 8d. `CLAUDE.md` and `README.md`

| Generated file | Content |
|---|---|
| `CLAUDE.md` | Mirrors source's `CLAUDE.md` 编码规范 section but mode-aware (drop `apiFetch` rule for local-first, drop repositories rule for backend-api). |
| `README.md` | One-paragraph project summary + quickstart (`npm install` / `npm start` / `npm run android` / `npm run ios`). |

- [ ] **Step 1: Add all template entries listed above**

Embed each as a string literal or function-of-opts entry in `TEMPLATES`, mirroring the patterns from Tasks 6 and 7. For minimal files (`migrations.ts`, `userRepository.ts`, `pages/register`, `pages/home`), write the content directly — no source file to copy from.

Example for `src/pages/home/index.tsx`:

```javascript
TEMPLATES['src/pages/home/index.tsx'] = (opts) => `import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Button } from '@/shared/ui/Button';
import { useAuthStore } from '@/shared/auth/authStore';
${opts.mode === 'local-first'
  ? "import { logout } from '@/shared/auth/api';"
  : "import { sessionStorage } from '@/shared/auth/sessionStorage';"}

export function HomeScreen() {
  const user = useAuthStore((s) => s.user);
  const clear = useAuthStore((s) => s.clear);
  const handleLogout = async () => {
    ${opts.mode === 'local-first' ? 'await logout();' : 'await sessionStorage.clear();'}
    clear();
    router.replace('/login');
  };
  return (
    <SafeAreaView className="flex-1 bg-bg-subtle items-center justify-center px-5">
      <Text className="text-2xl font-bold text-ink-900 mb-4">Welcome${'`'} + (user ? \`, \${user.displayName}\` : '') + ${'`'}</Text>
      <Button variant="ghost" onPress={handleLogout}>Logout</Button>
    </SafeAreaView>
  );
}

export default HomeScreen;
`;
```

(Note: when embedding template literals inside template literals, escape backticks carefully or use string concatenation. The pattern shown is one approach; another is to keep the inner code as a plain string with manual interpolation. Pick whichever stays readable.)

- [ ] **Step 2: Run tests**

Run: `node --test skills/scaffolding-expo-rn-app/test/install.test.mjs`

Expected: All 7 tests still PASS.

- [ ] **Step 3: Smoke test the full write path (manual, optional, requires network)**

```bash
node skills/scaffolding-expo-rn-app/scaffold.mjs --name smoke-app --mode local-first --target /tmp/smoke-app
cd /tmp/smoke-app && npm install && npx tsc --noEmit
```

Expected: install completes; `tsc --noEmit` exits 0.

If you skip this (e.g., no network), document that the smoke test was deferred — it doesn't affect the green status of the test suite.

---

## Task 9: Write top-level README.md and skill `docs/architecture.md`

**Files:**
- Create: `README.md` (repo root)
- Create: `skills/scaffolding-expo-rn-app/docs/architecture.md`

- [ ] **Step 1: Write top-level `README.md`**

```markdown
# Claude Code Skills

Personal skill library for Claude Code (and compatible CLIs). Each skill encodes a reusable technique or scaffolding workflow.

## Skills

| Skill | Description |
|---|---|
| [scaffolding-expo-rn-app](./skills/scaffolding-expo-rn-app/SKILL.md) | Scaffold a new Expo + React Native + TypeScript + NativeWind + Zustand app with `local-first` or `backend-api` data layer. |

## Install

Pick one method:

### A. Personal install (recommended)

Symlink each skill into your user-wide skill directory:

```bash
mkdir -p ~/.claude/skills
ln -s "$(pwd)/skills/scaffolding-expo-rn-app" ~/.claude/skills/scaffolding-expo-rn-app
```

Claude Code picks it up at session start.

### B. Per-project install

Symlink (or copy) into the consuming repo:

```bash
mkdir -p <your-repo>/.claude/skills
ln -s "$(pwd)/skills/scaffolding-expo-rn-app" <your-repo>/.claude/skills/scaffolding-expo-rn-app
```

### C. Direct invocation (no install)

The scaffold script is self-contained — you can run it without installing the skill:

```bash
node /path/to/this/repo/skills/scaffolding-expo-rn-app/scaffold.mjs \
    --name my-app --mode local-first
```

## Dev workflow

Run all install/CLI tests:

```bash
node --test skills/*/test/*.test.mjs
```

Requires Node 18+. No npm deps.

## Adding a new skill

```
skills/<skill-name>/
├── SKILL.md           # frontmatter (name + description) + body
├── <main-script>.mjs  # if the skill ships a script
├── test/              # node --test based tests for install/CLI surface
└── docs/              # long-form notes (optional)
```

Reference: [Anthropic Skill spec](https://agentskills.io/specification).

## License

Private. All rights reserved.
```

- [ ] **Step 2: Write `skills/scaffolding-expo-rn-app/docs/architecture.md`**

Content: long-form notes the SKILL.md body cross-references. Sections:

1. **Source project lineage** — points at `lingxi-chat/mobile` and the source files each template comes from.
2. **Directory rules verbatim** — pages/shared isolation, app/ thin re-exports, `@/*` alias.
3. **Token table** — the same color/radius/font.size values as SKILL.md but with rationale (why these specific shades).
4. **Mode comparison deep dive** — when to pick `local-first` vs `backend-api`, including the data-flow diagrams.
5. **Extending the scaffold** — how to add a new feature page after scaffold completes (the same recipe Claude should follow when working in a generated project).
6. **Known limitations** — copies from spec §11.

Length target: ~200–400 lines. No code blocks larger than 30 lines.

- [ ] **Step 3: Run tests**

Run: `node --test skills/scaffolding-expo-rn-app/test/install.test.mjs`

Expected: All 7 tests still PASS.

---

## Task 10: Final verification + single commit

**Files:**
- All previously created files
- `.git` state in repo root

- [ ] **Step 1: Run the full test suite one more time**

```bash
cd /Users/wangdong/Documents/git_ws/skills
node --test skills/*/test/*.test.mjs
```

Expected: `# pass 7  # fail 0`.

- [ ] **Step 2: Sanity check working tree**

```bash
git status
git diff --stat
```

Expected: Untracked files include `README.md`, `skills/scaffolding-expo-rn-app/**`, `docs/superpowers/specs/2026-05-15-*.md`, `docs/superpowers/plans/2026-05-15-*.md`. No tracked-file modifications other than the new files.

- [ ] **Step 3: Stage and commit (single commit)**

```bash
git add README.md skills/scaffolding-expo-rn-app docs/superpowers
git status
git commit -m "$(cat <<'EOF'
feat: add scaffolding-expo-rn-app skill

Introduces the skill repo's first skill: a generator that overlays
the lingxi-chat/mobile architecture (NativeWind v4 tokens, Zustand
stores, expo-router file routing, pages/shared layering) onto a
fresh `npx create-expo-app --template blank-typescript` project.

Supports two data-layer modes via --mode:
  - local-first: expo-sqlite + repository pattern (offline-first apps)
  - backend-api: apiFetch + sessionId + 401 global handling

Install/CLI surface is gated by 7 node --test cases (frontmatter
validity, --help, missing-arg errors, dry-run file plans per mode).
Template content fidelity is verified by reading against the
source project, not by automated tests.

Includes top-level README with three install methods, spec and
plan docs under docs/superpowers/.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

- [ ] **Step 4: Confirm the commit landed**

```bash
git log --oneline -1
git show --stat HEAD
```

Expected: One new commit; stat includes all the new files; working tree clean.

- [ ] **Step 5: Do NOT push** (no remote authorization given). If user later asks, run `git push -u origin main`.

---

## Self-Review

**Spec coverage check:**
- spec §3 (repo layout) → covered by Tasks 1, 2, 9
- spec §4 (Expo template overlay) → Task 5 (npx create-expo-app + rm + writeProject)
- spec §5 (CLI contract) → Tasks 3, 4
- spec §6 (generated structure) → Tasks 6, 7, 8 (with file-by-file map)
- spec §7 (SKILL.md outline) → Task 2
- spec §8 (top-level README) → Task 9
- spec §9 (7 tests, red-green) → Tasks 1, 4 (RED), Tasks 4 (GREEN)
- spec §10 (single commit) → Task 10
- spec §11 (risks documented) → Task 9 architecture.md §6

No gaps.

**Placeholder scan:** No TBDs. The minimal-content files (`pages/register`, `pages/home`, `migrations.ts`, `userRepository.ts`, `CLAUDE.md`, `README.md` in generated project) have concrete instructions in Task 8. The architecture.md outline in Task 9 specifies length and section list rather than embedding every line — acceptable because it's long-form prose, not code.

**Type consistency:** `parseArgs`, `validate`, `planFiles`, `writeProject`, `pathExists`, `TEMPLATES` all match across Tasks 3, 4, 5. `opts.mode` is the canonical key throughout; the two valid values are `'local-first'` and `'backend-api'` across spec, tests, CLI, and templates.
