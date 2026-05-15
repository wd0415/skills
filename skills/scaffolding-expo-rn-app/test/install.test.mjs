import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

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
