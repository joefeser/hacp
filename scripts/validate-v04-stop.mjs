import { readFile } from 'node:fs/promises';
import Ajv2020 from 'ajv/dist/2020.js';
import { digestEnvelope, digestRecord, loadValidators, schemaDiagnostics } from './compute-vectors.mjs';

const readSchema = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const ajv = new Ajv2020({ strict: true });
ajv.addSchema(await readSchema('../schemas/v0.3-candidate/common-defs.schema.json'));
const validateShape = ajv.compile(await readSchema('../schemas/v0.4-candidate/stop-response.schema.json'));
const antecedentValidators = await loadValidators();
const domain = 'io.hacp.stop-response.v0.4-candidate';

export function stopDigest({ digest, ...record }) {
  return digestEnvelope(domain, record);
}

function equalDigest(a, b) {
  return a?.algorithm === b.algorithm && a?.canonicalization === b.canonicalization
    && a?.digestDomain === b.digestDomain && a?.value === b.value;
}

function matches(ref, record, kind, idField) {
  const recordKind = kind.replaceAll('-', '_');
  return record?.recordKind === `hacp.v0_3_candidate.${recordKind}`
    && schemaDiagnostics(antecedentValidators, record).length === 0
    && ref.id === record[idField]
    && equalDigest(ref.digest, record.digest)
    && equalDigest(record.digest, digestRecord(kind, record));
}

// The caller supplies antecedents for this particular attempted invocation.
// Validation checks custody and consistency of the assertion.
export function validateStop(record, context) {
  if (!validateShape(record)) return ['STOP_SHAPE_INVALID'];
  const diagnostics = [];
  if (!equalDigest(record.digest, stopDigest(record))) diagnostics.push('STOP_DIGEST_MISMATCH');
  if (!context || typeof context !== 'object' || Array.isArray(context)) {
    return [...diagnostics, 'STOP_READBACK_UNAVAILABLE'];
  }
  const { packet, decisionReadback, successorInvocationId } = context;
  if (record.successorInvocationId !== successorInvocationId) diagnostics.push('STOP_ATTEMPT_MISMATCH');
  if (!matches(record.packet, packet, 'task-packet', 'packetId')) {
    diagnostics.push('STOP_PACKET_MISMATCH');
  }
  const readbackKind = decisionReadback && Object.hasOwn(decisionReadback, 'kind')
    ? decisionReadback.kind : undefined;
  const observedAbsence = readbackKind === 'absent' && Object.keys(decisionReadback).length === 1;
  const observedPresence = readbackKind === 'present' && Object.keys(decisionReadback).length === 2
    && Object.hasOwn(decisionReadback, 'decision') && decisionReadback.decision != null;
  if (!observedAbsence && !observedPresence) {
    diagnostics.push('STOP_READBACK_UNAVAILABLE');
  } else if (record.decisionBasis.kind !== readbackKind
    || (observedPresence && !matches(
      record.decisionBasis.decision, decisionReadback.decision, 'human-decision', 'decisionId'
    ))) {
    diagnostics.push('STOP_DECISION_BASIS_MISMATCH');
  }
  return diagnostics;
}
