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

These rules are written into the generated project's `CLAUDE.md` so Claude follows them automatically:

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

For long-form architecture notes (token rationale, data-flow diagrams, how to add a feature page after scaffold), see [`docs/architecture.md`](./docs/architecture.md).
