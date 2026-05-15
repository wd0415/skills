# Spec: `scaffolding-expo-rn-app` Skill

- **Date:** 2026-05-15
- **Author:** wangdong (via Claude)
- **Source project:** `/Users/wangdong/Documents/git_ws/lingxi-chat/mobile`
- **Target repo:** `/Users/wangdong/Documents/git_ws/skills`
- **Status:** approved (brainstorming complete, ready for implementation plan)

## 1. Goal

Capture the architecture of the **lingxi-chat mobile** project (Expo + RN + TS strict + NativeWind v4 + Zustand + expo-router + optional expo-sqlite repository pattern) as a **reusable Claude Code skill** named `scaffolding-expo-rn-app`. The skill produces a fresh project skeleton that already obeys the source project's hard conventions, so future RN apps can be started in seconds and immediately follow the same rules.

## 2. Non-Goals

- Not a generic "any RN app" generator — it is opinionated about the source stack.
- Not a migration tool for existing RN projects.
- Does not validate or enforce the conventions in the generated project (that's CLAUDE.md's job in the generated repo).
- TDD only covers skill installability and CLI surface — does **not** assert generated-file content fidelity to the source project.

## 3. Repo Layout

```
skills/
└── scaffolding-expo-rn-app/
    ├── SKILL.md              # frontmatter + architecture digest + CLI usage
    ├── scaffold.mjs          # main CLI, inlined templates, Node 18+ built-ins only
    ├── test/
    │   └── install.test.mjs  # node --test, install/CLI surface only
    └── docs/
        └── architecture.md   # long-form architecture notes (tokens, dir rules, deps)
docs/
└── superpowers/
    └── specs/
        └── 2026-05-15-scaffolding-expo-rn-app-skill-design.md  # this file
README.md                     # top-level: skill index + install methods + dev workflow
```

Decision: **multi-skill repo** (not a Claude Code plugin manifest, not a single-skill repo) — leaves room for future skills under `skills/`.

## 4. Delivery Form: Expo template + incremental overlay

`scaffold.mjs` does NOT hand-roll the whole Expo project. Flow:

1. Run `npx create-expo-app@latest <target> --template blank-typescript --no-install` (network-bound, one shot).
2. Delete a small set of starter files (`App.tsx`, default `tsconfig.json`, default `app.json`, default `index.ts`).
3. Overwrite/write ~30 files from inline string literals to layer on the architecture (see §6).
4. Print next-step hints.

Rationale: Expo template churn (RN version, Metro config, etc.) stays the official maintainer's problem; we only own the architecture overlay.

## 5. CLI Contract (`scaffold.mjs`)

```
node scaffold.mjs --name <app-name> --mode <local-first|backend-api>
                 [--target <dir>] [--dry-run] [--force] [-h|--help]
```

| Flag | Required | Default | Semantics |
|---|---|---|---|
| `--name` | yes | — | App name; populates `expo.name`, `slug`, package.json `name`, target dir if `--target` absent. Pattern: `^[a-z][a-z0-9-]*$`. |
| `--mode` | yes | — | `local-first` (expo-sqlite + repositories) OR `backend-api` (`apiFetch` + sessionId). Determines which subset of `src/shared/` is generated and which deps go into `package.json`. |
| `--target` | no | `./<name>` | Output directory. Must not exist unless `--force`. |
| `--dry-run` | no | false | Skips `npx create-expo-app` and file writes; prints the planned file list (one path per line, sorted) and exits 0. |
| `--force` | no | false | Allows overwriting existing target dir contents. |
| `--help`/`-h` | no | — | Prints usage, exits 0. |

Exit codes:
- 0 — success
- 1 — bad args / missing required flag
- 2 — pre-existing target dir without `--force`
- 3 — `create-expo-app` failed (relayed; not exercised in tests)

stdout in `--dry-run` is contract-grade — tests grep it.

## 6. Generated Project Structure

Common to both modes:

```
<target>/
├── app/
│   ├── _layout.tsx           # GestureHandlerRootView + AuthGate + Stack
│   ├── index.tsx             # auth-status redirect
│   ├── login.tsx             # re-export src/pages/login
│   ├── register.tsx          # re-export src/pages/register
│   └── (tabs)/
│       ├── _layout.tsx       # Tabs with Ionicons
│       └── home.tsx          # re-export src/pages/home
├── src/
│   ├── global.css            # @tailwind base/components/utilities
│   ├── pages/
│   │   ├── home/index.tsx
│   │   ├── login/index.tsx
│   │   └── register/index.tsx
│   └── shared/
│       ├── auth/
│       │   ├── api.ts                       # mode-dependent body
│       │   ├── AuthGate.tsx
│       │   ├── authBus.ts
│       │   ├── authStore.ts
│       │   ├── SessionExpiredModalHost.tsx
│       │   └── sessionStorage.ts
│       ├── stores/.gitkeep
│       ├── theme/tokens.ts                  # color/radius/font.size tokens
│       ├── types/.gitkeep
│       ├── ui/
│       │   ├── Button.tsx
│       │   ├── ConfirmModal.tsx
│       │   ├── PressableEffect.tsx
│       │   └── TextField.tsx
│       └── utils/
│           ├── text.ts
│           └── time.ts
├── index.ts                  # 'expo-router/entry'
├── nativewind-env.d.ts
├── babel.config.js           # nativewind preset
├── metro.config.js           # withNativeWind('./src/global.css')
├── tailwind.config.js        # imports tokens
├── tsconfig.json             # extends expo/tsconfig.base, strict, @/* alias
├── app.json                  # newArchEnabled, expo-router + expo-secure-store plugins
├── package.json              # mode-dependent deps
├── CLAUDE.md                 # conventions digest (so future Claude follows them)
├── README.md
└── .gitignore
```

Mode-specific:

- `local-first` adds:
  - `src/shared/db/{index,ids,migrations,transaction}.ts`
  - `src/shared/db/repositories/userRepository.ts` (skeletal; users only — no chat-specific tables)
  - `src/shared/local-services/localAuthService.ts`
  - `expo-sqlite` in package.json
- `backend-api` adds:
  - `src/shared/api/{client,config,errors}.ts`
  - `react-native-url-polyfill` in package.json
  - `apiFetch`-based body for `src/shared/auth/api.ts`

The `AuthGate`/`SessionExpiredModalHost`/`authStore` differ in initialization branch by mode (sqlite open vs. session restore from SecureStore).

## 7. SKILL.md Outline

Frontmatter:

```yaml
---
name: scaffolding-expo-rn-app
description: Use when starting a new React Native app with Expo, TypeScript, NativeWind, and the pages/shared layered architecture — runs a scaffold script that generates the project skeleton with either local-first SQLite or backend-API data layer.
---
```

Body sections:

1. **Overview** — one-line core principle.
2. **When to Use** — triggering conditions; NOT for adding features to existing apps.
3. **Quick Start** — one-liner command.
4. **Mode Selection** — table comparing `local-first` vs `backend-api`.
5. **Generated Architecture Constraints** — the hard rules from the source project, abbreviated. Same rules end up in the generated `CLAUDE.md`.
6. **Design Tokens Reference** — color / radius / font.size table.
7. **Common Mistakes** — wrong/missing `--mode`, target dir collisions, network failure during `create-expo-app`.
8. **Verification** — what "good" looks like after scaffold (`tsc --noEmit` clean, `npm start` opens Metro).

## 8. Top-level README.md

Sections:

1. Title + one-line purpose.
2. **Skills index** — table: `scaffolding-expo-rn-app` → link.
3. **Install** (three options):
   - Personal: symlink to `~/.claude/skills/`.
   - Per-project: symlink/copy to `<repo>/.claude/skills/`.
   - Direct: invoke `node skills/<name>/scaffold.mjs ...` without installing.
4. **Dev workflow** — `node --test skills/*/test/*.test.mjs` runs the full suite.
5. **Add a new skill** — directory convention reminder.
6. License placeholder.

## 9. Testing (red-green, install-only)

Runner: `node --test` (Node 18+ built-in).

File: `skills/scaffolding-expo-rn-app/test/install.test.mjs`. Test cases:

1. **frontmatter valid** — `SKILL.md` parseable, contains `name` + `description`, total frontmatter ≤ 1024 chars, `name` matches `^[a-z0-9-]+$` and equals `scaffolding-expo-rn-app`.
2. **description starts with "Use when"** — CSO compliance.
3. **scaffold.mjs syntactically valid** — `node --check scaffold.mjs` exit 0.
4. **--help works** — exit 0, stdout non-empty, mentions `--name` and `--mode`.
5. **bad args fail loudly** — invoking without `--name` or without `--mode` exits non-zero with a stderr message.
6. **dry-run / local-first** — stdout file plan contains `src/shared/db/index.ts` and does NOT contain `src/shared/api/client.ts`.
7. **dry-run / backend-api** — stdout file plan contains `src/shared/api/client.ts` and does NOT contain `src/shared/db/index.ts`.

Red phase: write tests first against placeholder/missing files → confirm all 7 fail with informative messages.

Green phase: implement SKILL.md + scaffold.mjs (CLI + dry-run plan) → all 7 pass.

Refactor phase: fill in the remaining template strings for full file generation (not test-covered, but verified manually by reading the inline templates against the source project files).

**Explicitly out of test scope:** real `npx create-expo-app` invocation, `tsc` validation of generated code, byte-for-byte template fidelity to source project.

## 10. Commit Strategy

- Single commit after all 7 tests pass. Commit message scope: introducing the skill + README + tests + spec doc + plan doc.
- No remote push (not authorized).
- Spec and plan docs go into `docs/superpowers/specs/` and `docs/superpowers/plans/` in the same commit.

## 11. Open Risks / Future Work

- `create-expo-app` template structure may shift across Expo majors; the overlay file list is pinned to Expo 54-style. Bumping Expo majors will require revising the post-template cleanup step.
- The source project's `apiFetch` hardcodes a Vercel URL for `API_BASE`; the scaffold uses an `EXPO_PUBLIC_API_BASE` env var + a localhost fallback instead.
- Repository pattern in generated `local-first` mode includes only `users` + `app_settings` tables. Project-specific tables (conversations, messages, model bindings, etc.) are NOT scaffolded — they belong to a feature plan, not the base architecture.
- No CI configured in this repo yet; tests must be run locally.
