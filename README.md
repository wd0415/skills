# Claude Code Skills

Personal skill library for Claude Code (and compatible CLIs). Each skill encodes a reusable technique or scaffolding workflow.

## Skills

| Skill | Description |
|---|---|
| [scaffolding-expo-rn-app](./skills/scaffolding-expo-rn-app/SKILL.md) | Scaffold a new Expo + React Native + TypeScript + NativeWind + Zustand app with `local-first` or `backend-api` data layer. |

## Install

Pick one method.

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

Requires Node 18+. No npm deps for the skill itself; scaffold.mjs uses only Node built-ins. The scaffolded app's `npm install` is a separate step run inside the generated project.

## Adding a new skill

```
skills/<skill-name>/
├── SKILL.md           # frontmatter (name + description) + body
├── <main-script>.mjs  # optional, if the skill ships a script
├── test/              # node --test based tests for install/CLI surface
└── docs/              # long-form notes (optional)
```

Frontmatter rules (per the [Anthropic Skill spec](https://agentskills.io/specification)):

- Two required fields: `name` (kebab-case letters/digits/hyphens only) and `description` (start with "Use when ...").
- Total frontmatter ≤ 1024 characters.

## License

Private. All rights reserved.
