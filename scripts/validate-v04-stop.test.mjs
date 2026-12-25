import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildConformancePackage, digestRecord } from './compute-vectors.mjs';
import { stopDigest, validateStop } from './validate-v04-stop.mjs';

const { artifacts } = await buildConformancePackage();
const stopRecords = artifacts.filter(({ path }) => path.startsWith('valid/stop/'));
const getRecord = (role) => stopRecords.find((entry) => entry.role === role).record;
const packet = getRecord('task_packet');
const decision = getRecord('authority_basis_decision');
const base = {
  recordKind: 'hacp.v0_4_candidate.stop_response',
  schemaVersion: 'hacp-0.4-candidate',
  stopId: 'synthetic-stop-52',
  packet: { id: packet.packetId, digest: packet.digest },
  decisionBasis: { kind: 'absent' },
  profileId: 'hacp-accountable-continuation-v0.3-candidate',
  successorInvocationId: 'synthetic-attempt-52',
  stopReason: 'MISSING_AUTHORITY',
  whatDoesNotLineUp: 'No successor decision was presented.',
  evidenceRefs: ['synthetic-attempt-log'],
  minimalCorrection: 'Obtain a human decision for the exact successor.',
  successorWorkBegan: false,
  boundaryStatement: 'The stop records the refusal asserted by the producer.',
};
const context = { packet, successorInvocationId: base.successorInvocationId, decisionReadback: { kind: 'absent' } };
const withDecision = (record = decision) => ({ ...context, decisionReadback: { kind: 'present', decision: record } });
const present = {
  ...base,
  decisionBasis: { kind: 'present', decision: { id: decision.decisionId, digest: decision.digest } },
  whatDoesNotLineUp: 'The supplied decision was insufficient for this attempt.',
};
const seal = (record) => ({ ...record, digest: stopDigest(record) });

test('accepts an absent basis for the matching attempted packet', () => {
  assert.deepEqual(validateStop(seal(base), context), []);
});

test('accepts a present basis only with the exact presented decision', () => {
  const record = seal(present);
  assert.deepEqual(validateStop(record, withDecision()), []);
  assert.deepEqual(validateStop(record, context), ['STOP_DECISION_BASIS_MISMATCH']);
  const revised = { ...decision, decisionReason: 'Changed synthetic revision.' };
  revised.digest = digestRecord('human-decision', revised);
  assert.deepEqual(validateStop(record, withDecision(revised)),
    ['STOP_DECISION_BASIS_MISMATCH']);
});

test('absent basis cannot conceal a decision supplied for this attempt', () => {
  assert.deepEqual(validateStop(seal(base), withDecision()),
    ['STOP_DECISION_BASIS_MISMATCH']);
});

test('52-R1/R3 unavailable readback cannot establish observed absence', () => {
  const { decisionReadback, ...incompleteContext } = context;
  const record = seal(base);
  for (const readback of [
    null, undefined, incompleteContext, { ...incompleteContext, presentedDecision: null },
    ...[null, {}, { kind: 'unknown' }, { kind: 'present' }, { kind: 'present', decision: null },
      { kind: 'absent', decision }].map((value) => ({ ...context, decisionReadback: value })),
  ]) {
    assert.deepEqual(validateStop(record, readback), ['STOP_READBACK_UNAVAILABLE']);
  }
});

test('52-R2/R5 strict conditional allows a stale stop with a present basis', () => {
  assert.deepEqual(validateStop(seal({ ...present, stopReason: 'STALE_PACKET' }), withDecision()), []);
  assert.deepEqual(validateStop(seal({ ...base, stopReason: 'STALE_PACKET' }), context),
    ['STOP_SHAPE_INVALID']);
});

test('52-R5 rejects altered antecedent bodies even when their declared digests match', () => {
  const record = seal(base);
  const changedPacket = { ...packet, boundaryStatement: 'Changed with the original digest.' };
  assert.deepEqual(validateStop(record, { ...context, packet: changedPacket }), ['STOP_PACKET_MISMATCH']);
  const changedDecision = { ...decision, decisionReason: 'Changed with the original digest.' };
  assert.deepEqual(validateStop(seal(present), withDecision(changedDecision)),
    ['STOP_DECISION_BASIS_MISMATCH']);
});

test('52-R5 rejects a mismatched packet ID and a swapped digest domain', () => {
  const wrongId = { ...base, packet: { ...base.packet, id: 'different-packet' } };
  assert.deepEqual(validateStop(seal(wrongId), context), ['STOP_PACKET_MISMATCH']);
  const wrongDomain = { ...base, packet: { ...base.packet, digest: decision.digest } };
  assert.deepEqual(validateStop(seal(wrongDomain), context), ['STOP_SHAPE_INVALID']);
});

test('rejects sentinel IDs, missing basis, inconsistent reason and a claimed start', () => {
  for (const mutation of [
    { decisionId: 'none' }, { decisionBasis: { kind: 'absent', id: 'none' } },
    { decisionBasis: undefined },
    { decisionBasis: { kind: 'present' } }, { decisionBasis: null },
    { stopReason: 'STALE_PACKET' }, { successorWorkBegan: true },
  ]) {
    const record = { ...base, ...mutation };
    if (record.decisionBasis === undefined) delete record.decisionBasis;
    assert.deepEqual(validateStop(seal(record), context), ['STOP_SHAPE_INVALID']);
  }
});

test('rejects a different packet revision or attempt even with a valid stop digest', () => {
  const revised = { ...packet, boundaryStatement: 'Changed synthetic packet revision.' };
  revised.digest = digestRecord('task-packet', revised);
  assert.deepEqual(validateStop(seal(base), { ...context, packet: revised }), ['STOP_PACKET_MISMATCH']);
  assert.deepEqual(validateStop(seal({ ...base, successorInvocationId: 'different-attempt' }), context),
    ['STOP_ATTEMPT_MISMATCH']);
});

test('checks the stop digest independently of the shape and matching antecedents', () => {
  assert.deepEqual(validateStop({ ...seal(base), minimalCorrection: 'Different text.' }, context),
    ['STOP_DIGEST_MISMATCH']);
});

test('52-R5 stop digest matches the pinned canonical envelope vector', () => {
  const expected = {
    algorithm: 'sha256',
    canonicalization: 'json-rfc8785-jcs',
    digestDomain: 'io.hacp.stop-response.v0.4-candidate',
    value: '8c8d1c9f1b9e3c7ef54781ea2ada95cd3ace046316fd53da58061facbf0fe2db',
  };
  const input = { stopId: 'synthetic-vector-52', decisionBasis: { kind: 'absent' } };
  assert.deepEqual(stopDigest(input), expected);
  assert.deepEqual(stopDigest({ ...input, digest: expected }), expected);
});
