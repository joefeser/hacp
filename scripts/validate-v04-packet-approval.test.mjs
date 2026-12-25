import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { buildConformancePackage, digestRecord } from './compute-vectors.mjs';
import { approvalDigest, checkPacketApproval } from './validate-v04-packet-approval.mjs';

const examples = new URL('../schemas/v0.4-candidate/examples/packet-approval/', import.meta.url);
const fixture = async (name) => JSON.parse(await readFile(new URL(name + '.json', examples), 'utf8'));
const { artifacts } = await buildConformancePackage();
const packet = artifacts.find(({ path }) => path === 'valid/success/task-packet.valid.json').record;
const request = await fixture('request');
const decision = await fixture('approve');
const input = { packet, request, decision };
const decisionRef = { id: decision.decisionId, digest: decision.digest };
const readback = {
  now: '2030-01-01T12:04:00.000Z',
  supportedProfile: request.profile,
  proposal: { packet: request.packet, profile: request.profile, action: request.proposedAction },
  currentRequest: decision.request,
  humanAct: { actorId: decision.actor.id, authEventRef: decision.actor.authEventRef, decision: decisionRef },
  approverAuthority: { actorId: decision.actor.id, request: decision.request },
  approvalStatus: { state: 'unused', decision: decisionRef },
};
const rejected = (diagnostic) => ({ diagnostic, approvalEligible: false });

test('73-B1/B2 an exact approved proposal is eligible, and a pending request is not', () => {
  assert.deepEqual(checkPacketApproval(input, readback), {
    diagnostic: 'APPROVAL_ELIGIBLE', approvalEligible: true,
  });
  assert.deepEqual(checkPacketApproval({ packet, request }, readback), rejected('AWAITING_DECISION'));
});

for (const kind of ['reject', 'defer', 'return_for_clarification']) {
  test(`73-B3/B4/B5 ${kind} has no approval scope or eligibility`, async () => {
    const response = await fixture(kind);
    const evidence = {
      ...readback,
      humanAct: {
        ...readback.humanAct,
        authEventRef: response.actor.authEventRef,
        decision: { id: response.decisionId, digest: response.digest },
      },
    };
    assert.deepEqual(checkPacketApproval({ packet, request, decision: response }, evidence), rejected(kind));
    const withScope = {
      ...response, response: { ...response.response, approvedScope: request.requestedScope },
    };
    withScope.digest = approvalDigest('decision', withScope);
    assert.deepEqual(checkPacketApproval({ packet, request, decision: withScope }, evidence),
      rejected('RECORD_SHAPE_INVALID'));
  });
}

test('73-C1/C2 changed packet and reissued request cannot reuse the approval', () => {
  const revised = { ...packet, boundaryStatement: 'Different packet revision.' };
  revised.digest = digestRecord('task-packet', revised);
  assert.deepEqual(checkPacketApproval({ ...input, packet: revised }, readback), rejected('PACKET_MISMATCH'));
  const reissued = { ...request, expiresAt: '2030-01-01T12:20:00.000Z' };
  reissued.digest = approvalDigest('request', reissued);
  assert.deepEqual(checkPacketApproval({ ...input, request: reissued }, readback), rejected('REQUEST_MISMATCH'));
});

test('73-C3/C4 a different profile or operation fails the independent readback check', () => {
  assert.deepEqual(checkPacketApproval(input, {
    ...readback, supportedProfile: { ...request.profile, version: 'other-version' },
  }), rejected('PROFILE_UNSUPPORTED'));
  assert.deepEqual(checkPacketApproval(input, {
    ...readback, proposal: { ...readback.proposal, action: { ...request.proposedAction, parameters: { wave: 'wave-2' } } },
  }), rejected('PROPOSAL_MISMATCH'));
});

test('73-C5/C6 forged actor and mismatched decision evidence fail', () => {
  for (const act of [
    { ...readback.humanAct, actorId: 'other-owner' },
    { ...readback.humanAct, decision: { ...decisionRef, id: 'unrelated-decision' } },
  ]) assert.deepEqual(checkPacketApproval(input, { ...readback, humanAct: act }), rejected('HUMAN_ACT_UNVERIFIED'));
});

test('73-C7/C8/C9 revoked, consumed and expired approvals are ineligible', () => {
  for (const [state, diagnostic] of [['revoked', 'APPROVAL_REVOKED'], ['consumed', 'APPROVAL_CONSUMED']]) {
    assert.deepEqual(checkPacketApproval(input, {
      ...readback, approvalStatus: { ...readback.approvalStatus, state },
    }), rejected(diagnostic));
  }
  assert.deepEqual(checkPacketApproval(input, { ...readback, now: decision.response.expiresAt }),
    rejected('APPROVAL_EXPIRED'));
});

test('73-C10 a decision at the request deadline fails', () => {
  const late = { ...decision, createdAt: request.expiresAt };
  late.digest = approvalDigest('decision', late);
  assert.deepEqual(checkPacketApproval({ ...input, decision: late }, { ...readback, now: late.createdAt }),
    rejected('DECISION_OUTSIDE_REQUEST_WINDOW'));
});

test('73-L1 a verified act and authority do not substitute for approval status', () => {
  const { approvalStatus, ...noStatus } = readback;
  assert.deepEqual(checkPacketApproval(input, noStatus), rejected('APPROVAL_STATUS_UNVERIFIED'));
  assert.deepEqual(checkPacketApproval(input, { ...noStatus, approvalStatus }), {
    diagnostic: 'APPROVAL_ELIGIBLE', approvalEligible: true,
  });
});

test('73-L2 a current consumed readback refuses replay of the exact eligible approval', () => {
  assert.deepEqual(checkPacketApproval(input, readback), {
    diagnostic: 'APPROVAL_ELIGIBLE', approvalEligible: true,
  });
  assert.deepEqual(checkPacketApproval(input, {
    ...readback, approvalStatus: { ...readback.approvalStatus, state: 'consumed' },
  }), rejected('APPROVAL_CONSUMED'));
});

test('73-L3 a consumed status for a different digest is not evidence about this approval', () => {
  const consumed = { ...readback.approvalStatus, state: 'consumed' };
  assert.deepEqual(checkPacketApproval(input, { ...readback, approvalStatus: consumed }),
    rejected('APPROVAL_CONSUMED'));
  const other = { ...decision, createdAt: '2030-01-01T12:03:01.000Z' };
  other.digest = approvalDigest('decision', other);
  assert.notDeepEqual(other.digest, decision.digest);
  assert.deepEqual(checkPacketApproval(input, {
    ...readback, approvalStatus: { ...consumed, decision: { ...decisionRef, digest: other.digest } },
  }), rejected('APPROVAL_STATUS_UNVERIFIED'));
});

test('UA-73-02 a supported profile must also be bound to the exact proposal', () => {
  const other = { ...request, profile: { ...request.profile, version: 'another-supported-version' } };
  other.digest = approvalDigest('request', other);
  assert.deepEqual(checkPacketApproval({ packet, request: other }, {
    ...readback, supportedProfile: other.profile,
  }), rejected('PROPOSAL_MISMATCH'));
});

test('a declared, supported profile ID cannot be replaced by agreement in readback', () => {
  const other = { ...request, profile: { ...request.profile, id: 'another-supported-profile' } };
  other.digest = approvalDigest('request', other);
  assert.deepEqual(checkPacketApproval({ packet, request: other }, {
    ...readback,
    supportedProfile: other.profile,
    proposal: { ...readback.proposal, profile: other.profile },
    currentRequest: { id: other.requestId, digest: other.digest },
  }), rejected('PROFILE_UNSUPPORTED'));
});

test('UA-73-04 authenticated approval still requires authority for the exact request', () => {
  assert.deepEqual(checkPacketApproval(input, {
    ...readback, approverAuthority: { ...readback.approverAuthority, actorId: 'different-owner' },
  }), rejected('APPROVER_AUTHORITY_UNVERIFIED'));
});

test('UA-73-06 request expiry and approval expiry are independently checked', () => {
  assert.deepEqual(checkPacketApproval(input, { ...readback, now: request.expiresAt }),
    { diagnostic: 'APPROVAL_ELIGIBLE', approvalEligible: true });
  assert.deepEqual(checkPacketApproval({ packet, request }, { ...readback, now: request.expiresAt }),
    rejected('REQUEST_EXPIRED'));
});

test('UA-73-05 a reissued request qualifies with its own fresh human approval', () => {
  const fresh = { ...request, requestId: 'synthetic-wave-request-73-reissued' };
  fresh.digest = approvalDigest('request', fresh);
  const response = {
    ...decision,
    decisionId: 'synthetic-reissued-approval',
    request: { id: fresh.requestId, digest: fresh.digest },
    actor: { ...decision.actor, authEventRef: 'synthetic-reissued-auth' },
  };
  response.digest = approvalDigest('decision', response);
  const ref = { id: response.decisionId, digest: response.digest };
  assert.deepEqual(checkPacketApproval({ packet, request: fresh, decision: response }, {
    ...readback,
    currentRequest: response.request,
    humanAct: { actorId: response.actor.id, authEventRef: response.actor.authEventRef, decision: ref },
    approverAuthority: { actorId: response.actor.id, request: response.request },
    approvalStatus: { state: 'unused', decision: ref },
  }), { diagnostic: 'APPROVAL_ELIGIBLE', approvalEligible: true });
  assert.deepEqual(checkPacketApproval({ ...input, request: fresh }, readback), rejected('REQUEST_MISMATCH'));
  assert.deepEqual(checkPacketApproval(input, { ...readback, currentRequest: response.request }),
    rejected('REQUEST_NOT_CURRENT'));
});

test('WITS-73-01 no implicit proposal or current request readback', () => {
  assert.deepEqual(checkPacketApproval(input, { ...readback, proposal: undefined }), rejected('PROPOSAL_MISMATCH'));
  assert.deepEqual(checkPacketApproval(input, { ...readback, currentRequest: undefined }), rejected('REQUEST_NOT_CURRENT'));
});
