import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import Ajv2020 from 'ajv/dist/2020.js';
import { digestEnvelope, digestRecord, loadValidators, schemaDiagnostics } from './compute-vectors.mjs';

const readSchema = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const ajv = new Ajv2020({ strict: true });
ajv.addSchema(await readSchema('../schemas/v0.3-candidate/common-defs.schema.json'));
const schema = await readSchema('../schemas/v0.4-candidate/decision-intake-refusal.schema.json');
const validateShape = ajv.compile(schema);
const validateObservation = ajv.compile({ $ref: schema.$id + '#/$defs/observation' });
const antecedentValidators = await loadValidators();

export function decisionIntakeRefusalDigest({ digest, ...record }) {
  return digestEnvelope('io.hacp.decision-intake-refusal.v0.4-candidate', record);
}

// The caller supplies independent attempt/intake readback. This verifies
// agreement with that readback, not its origin or the absence of execution.
export function validateDecisionIntakeRefusal(record, context) {
  if (!validateShape(record)) return ['REFUSAL_SHAPE_INVALID'];
  const diagnostics = [];
  if (!isDeepStrictEqual(record.digest, decisionIntakeRefusalDigest(record))) {
    diagnostics.push('REFUSAL_DIGEST_MISMATCH');
  }
  if (!context || typeof context !== 'object' || Array.isArray(context)
    || !context.packet || typeof context.successorInvocationId !== 'string'
    || !context.successorInvocationId) return [...diagnostics, 'REFUSAL_READBACK_UNAVAILABLE'];

  const { packet, successorInvocationId, decisionReadback } = context;
  if (record.successorInvocationId !== successorInvocationId) diagnostics.push('REFUSAL_ATTEMPT_MISMATCH');
  if (packet.recordKind !== 'hacp.v0_3_candidate.task_packet'
    || schemaDiagnostics(antecedentValidators, packet).length
    || record.packet.id !== packet.packetId
    || !isDeepStrictEqual(record.packet.digest, packet.digest)
    || !isDeepStrictEqual(packet.digest, digestRecord('task-packet', packet))) {
    diagnostics.push('REFUSAL_PACKET_MISMATCH');
  }
  if (!decisionReadback || typeof decisionReadback !== 'object' || Array.isArray(decisionReadback)) {
    return [...diagnostics, 'REFUSAL_READBACK_UNAVAILABLE'];
  }
  const { kind, ...observation } = decisionReadback;
  if ((kind === 'absent' && Object.keys(observation).length === 0)
    || (kind === 'present' && Object.keys(observation).length === 1
      && observation.decision?.recordKind === 'hacp.v0_3_candidate.human_decision'
      && schemaDiagnostics(antecedentValidators, observation.decision).length === 0
      && isDeepStrictEqual(observation.decision.digest, digestRecord('human-decision', observation.decision)))) {
    return [...diagnostics, 'REFUSAL_OBSERVATION_MISMATCH'];
  }
  if (kind !== 'unusable' || !validateObservation(observation)) {
    return [...diagnostics, 'REFUSAL_READBACK_UNAVAILABLE'];
  }
  if (!isDeepStrictEqual(record.observation, observation)) diagnostics.push('REFUSAL_OBSERVATION_MISMATCH');
  return diagnostics;
}
