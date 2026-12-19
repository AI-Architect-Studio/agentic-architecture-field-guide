import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createWorkspace } from './review.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const raw = read('../consultant-brief/decision.json');
const proposal = { caseId: 'lost-state', rationale: 'Resume only with the original source list.' };

for (const fixture of JSON.parse(read('cases.json'))) {
  test(fixture.name, () => {
    const input = JSON.parse(raw);
    Object.assign(input.economics, fixture.changes);
    const service = createWorkspace();
    const job = service.submit('a', JSON.stringify(input));
    assert.deepEqual(job.receipt.reasons, fixture.reasons);
    assert.equal(job.receipt.status, fixture.status);
    assert.equal(job.receipt.releaseAuthorized, false);
    if (fixture.status === 'held') {
      assert.equal(job.context, null);
      assert.throws(() => service.evaluate('a', job.revision, proposal), /hold/);
    } else {
      assert.equal(job.receipt.totalPerAccepted, 8.32);
      assert.equal(job.receipt.cash, 24);
    }
  });
}

test('retries consume one slot, changed bytes need a fresh key, workspace scopes stay separate', () => {
  const a = createWorkspace({ capacity: 1 });
  const b = createWorkspace({ capacity: 1 });
  const job = a.submit('x', raw);
  assert.equal(a.submit('x', raw), job);
  assert.throws(() => a.submit('x', raw + ' '), /new request/);
  assert.throws(() => a.submit('y', raw), /capacity/);
  assert.throws(() => b.evaluate('x', job.revision, proposal), /stale/);
  assert.ok(b.submit('x', raw));
});

test('wrong file then recovery with the same id', () => {
  const a = createWorkspace({ capacity: 1 });
  for (const bad of [read('cases.json'), '', '{}', 'x'.repeat(65537)]) {
    assert.throws(() => a.submit('x', bad), /decision/);
  }
  assert.equal(a.submit('x', raw).receipt.evidence, 'FORECAST_ONLY');
});

test('hold back expected answers and reject oversized context without truncating', () => {
  const job = createWorkspace().submit('x', raw);
  const c = JSON.parse(job.context);
  assert.deepEqual(Object.keys(c), ['job', 'option', 'tradeoff', 'failures']);
  for (const row of c.failures) assert.deepEqual(Object.keys(row), ['id', 'trigger']);
  const size = Buffer.byteLength(job.context);
  assert.equal(size, job.receipt.contextBytes);
  assert.throws(() => createWorkspace({ maxContextBytes: size - 1 }).submit('x', raw), /Context limit/);
  assert.ok(createWorkspace({ maxContextBytes: size }).submit('x', raw));
});

test('proposal is bound to the exact input and cannot grant release', () => {
  const a = createWorkspace();
  const { revision } = a.submit('x', raw);
  assert.throws(() => a.evaluate('x', 'old', proposal), /stale/);
  for (const bad of [null, { ...proposal, releaseAuthorized: true }, { ...proposal, caseId: 'other' },
    { ...proposal, rationale: ' ' }, { ...proposal, rationale: 'x'.repeat(501) }]) {
    assert.throws(() => a.evaluate('x', revision, bad), /caseId/);
  }
  const receipt = a.evaluate('x', revision, proposal);
  assert.equal(receipt.releaseAuthorized, false);
  assert.equal(receipt.status, 'awaiting_review');
  assert.match(receipt.proposalDigest, /^[a-f0-9]{64}$/);
});

test('CLI gives actionable wrong-file feedback and retries with no installation', () => {
  const run = (...args) => spawnSync(process.execPath, ['review.mjs', ...args], {
    cwd: fileURLToPath(new URL('.', import.meta.url)), timeout: 5000, encoding: 'utf8',
  });
  const wrong = run('cases.json');
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /consultant-brief/);
  const retry = run();
  assert.equal(retry.status, 0);
  assert.equal(JSON.parse(retry.stdout).receipt.status, 'awaiting_review');
  const dir = mkdtempSync(join(tmpdir(), 'proposal-'));
  const file = join(dir, 'proposal.json');
  const decision = '../consultant-brief/decision.json';
  try {
    const revision = JSON.parse(retry.stdout).receipt.revision;
    writeFileSync(file, JSON.stringify({ revision, ...proposal }));
    assert.equal(JSON.parse(run(decision, file).stdout).receipt.proposal.caseId, 'lost-state');
    writeFileSync(file, JSON.stringify({ revision: 'previous', ...proposal }));
    const stale = run(decision, file);
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /stale/);
  } finally {
    unlinkSync(file);
    rmdirSync(dir);
  }
});
