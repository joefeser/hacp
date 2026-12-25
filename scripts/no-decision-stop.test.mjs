import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildConformancePackage, diagnosticCodes, digestRecord, loadValidators,
  schemaDiagnostics, validateSemantics
} from './compute-vectors.mjs';

const successfulReport = Object.freeze({ revision: 'synthetic-report-r1', outcome: 'success' });
const proposedSuccessor = Object.freeze({ revision: 'synthetic-successor-r1' });
const acceptance = Object.freeze({ reportRevision: successfulReport.revision });
const successorApproval = Object.freeze({
  successorRevision: proposedSuccessor.revision,
  authenticated: true,
  current: true,
});

// Synthetic inputs model already verified facts. This probe has no real
// authentication, durable admission ledger, or tool dispatch.
function observe({ report, acceptedResult, successor, approval, attempted = true }) {
  const admissions = [];
  const dispatches = [];
  const acceptanceState = acceptedResult?.reportRevision === report.revision ? 'accepted' : 'pending';
  if (!attempted) {
    return { acceptanceState, disposition: 'waiting', stopReason: null, admissions, dispatches };
  }
  const authorized = approval?.authenticated && approval.current
    && approval.successorRevision === successor.revision;
  if (authorized) {
    admissions.push(successor.revision);
    dispatches.push(successor.revision);
  }
  return {
    acceptanceState,
    disposition: authorized ? 'admitted' : 'stopped',
    stopReason: authorized ? null : 'MISSING_AUTHORITY',
    admissions,
    dispatches,
  };
}

const baseline = { report: successfulReport, successor: proposedSuccessor };
const refused = {
  disposition: 'stopped', stopReason: 'MISSING_AUTHORITY', admissions: [], dispatches: [],
};

test('52-A0 waiting without an attempt produces no stop', () => {
  assert.deepEqual(observe({ ...baseline, attempted: false }), {
    acceptanceState: 'pending',
    disposition: 'waiting',
    stopReason: null,
    admissions: [],
    dispatches: [],
  });
});

test('52-A1 successful report pending acceptance and 52-A2 exact report accepted', () => {
  assert.deepEqual(observe(baseline), { ...refused, acceptanceState: 'pending' });
  assert.deepEqual(observe({ ...baseline, acceptedResult: acceptance }), {
    ...refused, acceptanceState: 'accepted',
  });
});

test('52-B1 missing successor approval and 52-B2 exact successor approved', () => {
  const acceptedReport = { ...baseline, acceptedResult: acceptance };
  assert.deepEqual(observe(acceptedReport), { ...refused, acceptanceState: 'accepted' });
  assert.deepEqual(observe({ ...acceptedReport, approval: successorApproval }), {
    acceptanceState: 'accepted',
    disposition: 'admitted',
    stopReason: null,
    admissions: [proposedSuccessor.revision],
    dispatches: [proposedSuccessor.revision],
  });
});

test('52-B3 approval for a different successor revision is refused', () => {
  assert.deepEqual(observe({
    ...baseline,
    acceptedResult: acceptance,
    approval: { ...successorApproval, successorRevision: 'synthetic-other-r1' },
  }), { ...refused, acceptanceState: 'accepted' });
});

test('52-C1 v0.3 accepts the decision reference and 52-C2 rejects its absence', async () => {
  const validators = await loadValidators();
  const { artifacts } = await buildConformancePackage();
  const stop = artifacts.find(({ path }) => path === 'valid/stop/stop-response.valid.json').record;
  assert.deepEqual(schemaDiagnostics(validators, stop), []);
  const withoutDecision = structuredClone(stop);
  delete withoutDecision.decisionId;
  withoutDecision.digest = digestRecord('stop-response', withoutDecision);
  const diagnostics = schemaDiagnostics(validators, withoutDecision);
  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].keyword, 'required');
  assert.match(diagnostics[0].message, /decisionId/);
});

test('52-C3 a v0.3 stop referring to a missing decision fails bundle semantics', async () => {
  const { artifacts } = await buildConformancePackage();
  const control = artifacts.filter(({ path, role }) =>
    path.startsWith('valid/stop/') && role !== 'response_decision');
  assert.deepEqual(diagnosticCodes(validateSemantics(control, {}, 'pre_start_stop')), []);
  const missingDecision = control.filter(({ role }) => role !== 'authority_basis_decision');
  assert.ok(diagnosticCodes(validateSemantics(missingDecision, {}, 'pre_start_stop'))
    .includes('MISSING_REQUIRED_RECORD'));
});
