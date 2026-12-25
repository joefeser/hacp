import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildConformancePackage, digestRecord } from './compute-vectors.mjs';
import { validateStop } from './validate-v04-stop.mjs';

const producer = fileURLToPath(new URL('../examples/v04-stop-interworking/emit-stop.py', import.meta.url));
const { artifacts } = await buildConformancePackage();
const preStart = artifacts.filter(({ path }) => path.startsWith('valid/stop/'));
const packet = preStart.find(({ role }) => role === 'task_packet').record;
const decision = preStart.find(({ role }) => role === 'authority_basis_decision').record;
const absent = {
  packet,
  successorInvocationId: 'synthetic-wire-attempt',
  decisionReadback: { kind: 'absent' },
};
const present = {
  ...absent,
  decisionReadback: { kind: 'present', decision },
  stopReason: 'STALE_PACKET',
};

function produce(input) {
  const result = spawnSync('python3', [producer], {
    input: JSON.stringify(input), encoding: 'utf8', timeout: 10_000,
  });
  assert.ifError(result.error);
  return result;
}

function exchange(input) {
  const result = produce(input);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test('52-W1/W2 independently produced absent and present stops validate', () => {
  const absentStop = exchange(absent);
  assert.deepEqual(absentStop.decisionBasis, { kind: 'absent' });
  assert.equal(absentStop.stopReason, 'MISSING_AUTHORITY');
  assert.deepEqual(validateStop(absentStop, absent), []);
  const presentStop = exchange(present);
  assert.deepEqual(presentStop.decisionBasis, {
    kind: 'present', decision: { id: decision.decisionId, digest: decision.digest },
  });
  assert.equal(presentStop.stopReason, 'STALE_PACKET');
  assert.deepEqual(validateStop(presentStop, present), []);
});

test('52-W3 unavailable readback prevents emission and cannot validate as absent', () => {
  const unavailable = { ...absent, decisionReadback: null };
  const attempt = produce(unavailable);
  assert.equal(attempt.status, 1);
  assert.equal(attempt.stdout, '');
  assert.match(attempt.stderr, /explicit decision observation required/);
  assert.deepEqual(validateStop(exchange(absent), unavailable), ['STOP_READBACK_UNAVAILABLE']);
});

test('52-W4 a valid digest cannot hide a presented decision', () => {
  assert.deepEqual(validateStop(exchange(absent), present), ['STOP_DECISION_BASIS_MISMATCH']);
});

test('52-W5/W6 a valid digest cannot substitute the packet revision or invocation', () => {
  const revision = { ...packet, boundaryStatement: 'A different synthetic packet revision.' };
  revision.digest = digestRecord('task-packet', revision);
  assert.deepEqual(validateStop(exchange({ ...absent, packet: revision }), absent), ['STOP_PACKET_MISMATCH']);
  assert.deepEqual(validateStop(exchange({ ...absent, successorInvocationId: 'another-attempt' }), absent),
    ['STOP_ATTEMPT_MISMATCH']);
});
