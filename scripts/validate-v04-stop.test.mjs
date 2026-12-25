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
const context = { packet, successorInvocationId: base.successorInvocationId, presentedDecision: null };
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
  assert.deepEqual(validateStop(record, { ...context, presentedDecision: decision }), []);
  assert.deepEqual(validateStop(record, context), ['STOP_DECISION_BASIS_MISMATCH']);
  const revised = { ...decision, decisionReason: 'Changed synthetic revision.' };
  revised.digest = digestRecord('human-decision', revised);
  assert.deepEqual(validateStop(record, { ...context, presentedDecision: revised }),
    ['STOP_DECISION_BASIS_MISMATCH']);
});

test('absent basis cannot conceal a decision supplied for this attempt', () => {
  assert.deepEqual(validateStop(seal(base), { ...context, presentedDecision: decision }),
    ['STOP_DECISION_BASIS_MISMATCH']);
});

test('missing readback cannot establish absent basis', () => {
  const { presentedDecision, ...incompleteContext } = context;
  assert.deepEqual(validateStop(seal(base), incompleteContext), ['STOP_DECISION_BASIS_MISMATCH']);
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
