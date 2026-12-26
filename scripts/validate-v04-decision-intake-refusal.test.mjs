import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { buildConformancePackage, digestRecord, loadValidators, schemaDiagnostics } from './compute-vectors.mjs';
import { stopDigest, validateStop } from './validate-v04-stop.mjs';
import { decisionIntakeRefusalDigest, validateDecisionIntakeRefusal } from './validate-v04-decision-intake-refusal.mjs';

const validators = await loadValidators();
const { artifacts } = await buildConformancePackage();
const fixture = (path, role) => artifacts.find((entry) => entry.path.startsWith(path) && entry.role === role).record;
const packet = fixture('valid/stop/', 'task_packet');
const other = fixture('valid/success/', 'task_packet');
const decision = {
  ...fixture('valid/stop/', 'authority_basis_decision'),
  packetId: other.packetId, packetDigest: other.digest,
};
decision.digest = digestRecord('human-decision', decision);
const ref = (id, digest) => ({ id, digest });
const attempt = { packet, successorInvocationId: 'synthetic-81-attempt' };
const evidenceRef = 'synthetic-intake-81';
const encode = (value) => Buffer.from(JSON.stringify(value));
const invalid = { ...decision };
delete invalid.actor;
const changed = { ...decision, decisionReason: 'Changed synthetic body with old digest.' };

// Synthetic intake observes delivery first. It never exports inputs or parser errors.
function intake(bytes) {
  if (bytes === undefined) return { kind: 'absent' };
  const unusable = (failureStage) => ({ kind: 'unusable', evidenceRef, failureStage });
  let value;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return unusable('parse');
  }
  if (value?.recordKind !== 'hacp.v0_3_candidate.human_decision'
    || schemaDiagnostics(validators, value).length) return unusable('schema');
  if (!isDeepStrictEqual(value.digest, digestRecord('human-decision', value))) return unusable('digest');
  return { kind: 'present', decision: value };
}

const base = {
  recordKind: 'hacp.v0_4_candidate.decision_intake_refusal',
  schemaVersion: 'hacp-0.4-candidate',
  refusalId: 'synthetic-81-refusal',
  packet: ref(packet.packetId, packet.digest),
  successorInvocationId: attempt.successorInvocationId,
  successorWorkBegan: false,
};
function refusal(failureStage, changes = {}) {
  const record = { ...base, observation: { evidenceRef, failureStage }, ...changes };
  return { ...record, digest: decisionIntakeRefusalDigest(record) };
}
const context = (decisionReadback) => ({ ...attempt, decisionReadback });
const parsed = context(intake(Buffer.from('{')));

for (const [id, bytes, basis, reason] of [
  ['81-A', undefined, { kind: 'absent' }, 'MISSING_AUTHORITY'],
  ['81-B', encode(decision), { kind: 'present', decision: ref(decision.decisionId, decision.digest) }, 'SCOPE_CONFLICT'],
]) {
  test(`${id} existing wire branch remains valid and contradicts unusable intake`, () => {
    const { refusalId, ...shared } = base;
    const stop = {
      ...shared, recordKind: 'hacp.v0_4_candidate.stop_response', stopId: refusalId,
      decisionBasis: basis, profileId: 'hacp-accountable-continuation-v0.3-candidate',
      stopReason: reason, whatDoesNotLineUp: 'Synthetic refusal.',
      evidenceRefs: [evidenceRef], minimalCorrection: 'Supply authority for this attempt.',
      boundaryStatement: 'Synthetic stop, not execution evidence.',
    };
    const readback = context(intake(bytes));
    assert.deepEqual(validateStop({ ...stop, digest: stopDigest(stop) }, readback), []);
    assert.deepEqual(validateDecisionIntakeRefusal(refusal('parse'), readback), ['REFUSAL_OBSERVATION_MISMATCH']);
  });
}

for (const [id, bytes, stage] of [
  ['81-C', Buffer.from('{'), 'parse'],
  ['81-D', encode(invalid), 'schema'],
  ['81-E', encode(changed), 'digest'],
]) {
  test(`${id} retains ${stage} without manufacturing decision identity`, () => {
    const readback = intake(bytes);
    assert.deepEqual(readback, { kind: 'unusable', evidenceRef, failureStage: stage });
    const record = refusal(stage);
    assert.deepEqual(validateDecisionIntakeRefusal(record, context(readback)), []);
    assert.deepEqual(validateStop(record, context(readback)), ['STOP_SHAPE_INVALID']);
  });
}

test('81-F missing or malformed attempt readback cannot corroborate refusal', () => {
  for (const readback of [undefined, attempt, { ...parsed, packet: null },
    context({ kind: 'unusable', evidenceRef }),
    context({ ...parsed.decisionReadback, decisionId: 'unverified' })]) {
    assert.deepEqual(validateDecisionIntakeRefusal(refusal('parse'), readback), ['REFUSAL_READBACK_UNAVAILABLE']);
  }
});

test('81-G intact readback with different stage or evidence reference contradicts refusal', () => {
  for (const change of [{ failureStage: 'schema' }, { evidenceRef: 'other-evidence' }]) {
    const readback = { ...parsed.decisionReadback, ...change };
    assert.deepEqual(validateDecisionIntakeRefusal(refusal('parse'), context(readback)), ['REFUSAL_OBSERVATION_MISMATCH']);
  }
});

test('81-H wrong invocation or packet revision cannot validate a freshly sealed refusal', () => {
  assert.deepEqual(validateDecisionIntakeRefusal(refusal('parse', { successorInvocationId: 'other-attempt' }), parsed),
    ['REFUSAL_ATTEMPT_MISMATCH']);
  assert.deepEqual(validateDecisionIntakeRefusal(refusal('parse', { packet: ref(other.packetId, other.digest) }), parsed),
    ['REFUSAL_PACKET_MISMATCH']);
});

test('81-I closed shape excludes identity, payload and start claims', () => {
  for (const change of [
    { decisionId: 'unverified' }, { decision: ref(decision.decisionId, decision.digest) },
    { observation: { ...refusal('parse').observation, raw: 'not-exportable' } },
    { successorWorkBegan: true },
  ]) assert.deepEqual(validateDecisionIntakeRefusal(refusal('parse', change), parsed), ['REFUSAL_SHAPE_INVALID']);
});

test('81-J tampering with a valid refusal leaves an invalid digest', () => {
  assert.deepEqual(validateDecisionIntakeRefusal({ ...refusal('parse'), refusalId: 'another-refusal' }, parsed),
    ['REFUSAL_DIGEST_MISMATCH']);
});
