# Architecture Notes — scaffolding-expo-rn-app

Long-form companion to `SKILL.md`. This document explains the *why* behind the layout the scaffold produces, so future Claude (and future humans) can extend a generated project without breaking its discipline.

## 1. Lineage

The architecture is distilled from the **lingxi-chat mobile** project (`lingxi-chat/mobile/`). Most generated files are byte-equivalent to that project's files. A few are minimal versions:

| Generated file | Trimmed vs. source |
|---|---|
| `src/shared/db/migrations.ts` | only `schema_migrations`, `users`, `app_settings` tables — chat-specific schemas are omitted, they belong to a feature plan, not a base scaffold |
| `src/shared/db/repositories/userRepository.ts` | skeletal user CRUD only |
| `src/shared/local-services/localAuthService.ts` | strips the chat-streaming finalize step |
| `app/_layout.tsx` | strips the `chat-room/[id]` route |
| `app/(tabs)/_layout.tsx` | keeps only the `home` tab (source has `chat`/`models`/`profile`) |
| `src/pages/login/index.tsx` | inlines the `AuthFormCard`/`AuthLinkText` pieces instead of importing extra UI files |
| `src/shared/api/config.ts` | uses `EXPO_PUBLIC_API_BASE` env + localhost fallback instead of the source's hardcoded Vercel URL |
| `src/shared/auth/SessionExpiredModalHost.tsx` | drops calls to feature stores (`bindings`, `conversations`, `message`) that don't exist in the scaffold |

Everything else (configs, theme tokens, UI primitives, auth store/bus/sessionStorage, util functions, `src/shared/db/{index,transaction,ids}.ts`, `apiFetch` body) is verbatim.

## 2. Directory Rules (Enforced via `CLAUDE.md`)

The generated `CLAUDE.md` carries these as project conventions. Claude (and any contributor) is expected to follow them.

- **`app/` is routing-only.** Each file in `app/` is either an expo-router config (`_layout.tsx`) or a one-line re-export from `src/pages/<name>/`. No business logic lives here.
- **`src/pages/<name>/` is a sealed unit.** Public surface = `index.tsx`'s default export. Inside the page, prefer relative imports (`./components/Foo`). Pages MUST NOT import from sibling pages.
- **`src/shared/*` is the shared trunk.** Anything reused by ≥ 2 pages belongs here. Subdirs: `api/` (backend-api mode only), `auth/`, `db/` + `local-services/` (local-first mode only), `stores/`, `theme/`, `types/`, `ui/`, `utils/`. Add new shared subdirs as the project grows.
- **`@/*` alias resolves to `src/*`.** Use `@/shared/...` for cross-layer imports. Never use deep `../../../shared/...` chains.

The `@/` alias is configured in `tsconfig.json` and recognized by Metro (via Expo's defaults).

## 3. Design Tokens — Rationale

The tokens in `src/shared/theme/tokens.ts` and their `tailwind.config.js` mapping are not arbitrary:

- **`color.brand`** is a 7-stop ramp (50–700, plus a 400). 500 is the action color; 600 is the pressed-state darken. The 50/100 tints power the `secondary` button variant and chat-bubble backgrounds.
- **`color.ink`** is the neutral text/border scale (slate). 900 = page-title, 700 = body, 500 = supporting copy, 400 = disabled, 200 = borders, 50 = subtle backgrounds.
- **`color.bg`** distinguishes `base` (cards, modals) from `subtle` (page background) — important for visual hierarchy on light theme.
- **`radius`** is power-of-progress: 6/10/14/20 with `pill: 9999` for fully rounded. Match the `xs..2xl` font scale.
- **`font.size`** is fixed-pt, not relative — lets the tailwind mapping emit hard `px` values so React Native gets numbers, not unitless strings.

When adding tokens: edit `tokens.ts` first, then mirror in `tailwind.config.js`. Both files are the source-of-truth for different consumers (JS code reads from `tokens`, JSX `className` reads via the Tailwind extension).

## 4. Mode Comparison — Deep Dive

### local-first

- App is **fully offline-capable**. The only network calls allowed are to user-configured third-party LLM providers, made directly from the client. Crucially: the app must work with no project-owned backend.
- Data persistence = `expo-sqlite` via `src/shared/db/`. Schema lives in `migrations.ts` (versioned, additive). All reads/writes go through `src/shared/db/repositories/<name>Repository.ts`.
- Auth = email + password hash stored in the local `users` table; "current user" pointer in `app_settings`. No tokens, no expiration.
- `AuthGate` does: `openDatabase()` → migrate → read `app_settings.current_user_id` → set `useAuthStore` accordingly.
- Logout = clear the `current_user_id` row.

When to pick: chat clients, journaling apps, note-takers, anything that should keep working with no network.

### backend-api

- App is **dependent on a project-owned HTTP backend**. The scaffold defaults `API_BASE` to `process.env.EXPO_PUBLIC_API_BASE ?? 'http://localhost:3001'`. Set `EXPO_PUBLIC_API_BASE` in CI / EAS for production builds.
- All HTTP goes through `apiFetch<T>(path, opts)`:
  - Injects `x-session-id` from `expo-secure-store` (when `opts.sessionId` provided, otherwise omitted — convenience for unauthenticated routes).
  - Times out at 12s by default; raises `ApiError({status: 0, code: 'TIMEOUT'|'NETWORK'})` on abort/network failures.
  - On HTTP 401 (except when `opts.skipAuthInterceptor`), emits `authBus.emitSessionExpired()`. `SessionExpiredModalHost` listens and shows a re-login prompt.
- Auth = sessionId in `expo-secure-store`. `AuthGate` checks `sessionStorage.get()` on boot.

When to pick: apps with team accounts, paid features, server-side persistence, multi-device sync.

## 5. Extending the Scaffold

After scaffolding completes, the recipe for adding a feature page X:

1. Create `src/pages/X/`:
   - `index.tsx` — exports `XScreen` (named) AND `default XScreen`.
   - `api.ts` — page-only network calls (use `apiFetch` for backend-api mode, or call into `src/shared/db/repositories/*` for local-first).
   - `components/` — page-private components, named exports only.
   - `hooks/`, `services/` as needed.
2. Add a thin re-export in `app/X.tsx` (or `app/(tabs)/X.tsx`, or `app/X/[id].tsx`): one line.
3. If introducing new tables (local-first), append a `version: 2` entry to `MIGRATIONS` — never edit prior versions.
4. If a cross-page concept emerges (a token, a UI primitive, a store), promote it to `src/shared/`.

What NOT to do:

- Don't `import` from another page directory (`src/pages/foo/...`) — always go via `src/shared/`.
- Don't `fetch(...)` directly — use `apiFetch` or repositories.
- Don't `StyleSheet.create({...})` for layout/typography/color — use `className`. Shadows and native animation properties are the only acceptable exception.

## 6. Known Limitations

(From the spec's risk section, kept here so the generated project's contributors see them.)

- The scaffold's `package.json` dependencies are pinned to Expo 54 versions. When Expo majors bump, this skill must be updated to match.
- `src/shared/db/migrations.ts` ships **only** the user-related tables. Adding tables for chat, settings, sync, etc. is the consumer's job — done by appending a `version: 2` migration.
- The `apiFetch` config uses `EXPO_PUBLIC_API_BASE` with a localhost fallback. Production builds MUST set the env var (e.g. in EAS or `.env.production`), otherwise the device will hit `localhost:3001` and fail.
- Logout in backend-api mode only clears the local session storage — there's no `POST /auth/logout` server call. Add one if your backend tracks sessions server-side.
- `simpleHash` in `localAuthService.ts` is NOT cryptographic. It's a placeholder for a real Argon2/scrypt/bcrypt-equivalent. Swap before shipping a security-sensitive app.

## 7. Testing the Skill

Run from the skill's parent repo root:

```bash
node --test skills/scaffolding-expo-rn-app/test/install.test.mjs
```

The tests verify:

1. SKILL.md has valid frontmatter (name kebab-case, description starts with "Use when", frontmatter ≤ 1024 chars).
2. `scaffold.mjs` parses, `--help` works, missing-arg invocations exit non-zero.
3. Dry-run file plans differ correctly across modes (`local-first` includes `db/`, `backend-api` includes `api/`).

The tests **do not** validate template content fidelity, real `npx create-expo-app` invocation, or `tsc` cleanliness of generated output. Those are verified manually by running the script against a temp directory.
