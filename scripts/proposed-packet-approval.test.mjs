import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildConformancePackage, digestRecord, loadValidators, schemaDiagnostics,
} from './compute-vectors.mjs';

const { artifacts } = await buildConformancePackage();
const validators = await loadValidators();
const success = artifacts.filter(({ path }) => path.startsWith('valid/success/'));
const packet = success.find(({ role }) => role === 'task_packet').record;
const decision = success.find(({ role }) => role === 'authority_basis_decision').record;

test('73-A1 existing decision with a review-finding basis passes schema validation', () => {
  assert.equal(decision.decisionRequest.kind, 'review_finding');
  assert.deepEqual(schemaDiagnostics(validators, decision), []);
});

test('73-A2 naming the exact proposed task packet as the request fails v0.3 validation', () => {
  const proposed = {
    ...decision,
    decisionRequest: { kind: 'task_packet', id: packet.packetId, digest: packet.digest },
  };
  proposed.digest = digestRecord('human-decision', proposed);
  const diagnostics = schemaDiagnostics(validators, proposed);
  assert.ok(diagnostics.some(({ keyword, message }) =>
    keyword === 'enum' && message.includes('/decisionRequest/kind')), diagnostics);
});

test('73-A3 omitting the request also fails v0.3 validation', () => {
  const { decisionRequest, ...withoutRequest } = decision;
  withoutRequest.digest = digestRecord('human-decision', withoutRequest);
  const diagnostics = schemaDiagnostics(validators, withoutRequest);
  assert.ok(diagnostics.some(({ keyword, message }) =>
    keyword === 'required' && message.includes("'decisionRequest'")), diagnostics);
});
