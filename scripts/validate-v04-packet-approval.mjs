import { readFile } from 'node:fs/promises';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { isDeepStrictEqual } from 'node:util';
import { digestEnvelope, digestRecord, loadValidators, schemaDiagnostics } from './compute-vectors.mjs';

const base = new URL('../schemas/', import.meta.url);
const schema = async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8'));
const ajv = new Ajv2020({ strict: true });
addFormats(ajv);
ajv.addSchema(await schema('v0.3-candidate/common-defs.schema.json'));
const requestShape = ajv.compile(await schema('v0.4-candidate/packet-approval-request.schema.json'));
const decisionShape = ajv.compile(await schema('v0.4-candidate/packet-approval-decision.schema.json'));
const v03 = await loadValidators();

export function approvalDigest(kind, { digest, ...record }) {
  return digestEnvelope(`io.hacp.packet-approval-${kind}.v0.4-candidate`, record);
}

function matchesRef(ref, id, digest) {
  return ref.id === id && isDeepStrictEqual(ref.digest, digest);
}

function sameScope(left, right) {
  return isDeepStrictEqual([...left].sort(), [...right].sort());
}

// This draft reads trusted observations supplied by the caller. It does
// not perform authentication, claim a slot, or start work.
export function checkPacketApproval({ packet, request, decision }, readback) {
  const result = (diagnostic, approvalEligible = false) => ({ diagnostic, approvalEligible });
  if (packet?.recordKind !== 'hacp.v0_3_candidate.task_packet'
    || schemaDiagnostics(v03, packet).length || !requestShape(request)
    || (decision !== undefined && !decisionShape(decision))) return result('RECORD_SHAPE_INVALID');
  if (!isDeepStrictEqual(packet.digest, digestRecord('task-packet', packet))
    || !isDeepStrictEqual(request.digest, approvalDigest('request', request))
    || (decision && !isDeepStrictEqual(decision.digest, approvalDigest('decision', decision)))) {
    return result('RECORD_DIGEST_MISMATCH');
  }
  if (!matchesRef(request.packet, packet.packetId, packet.digest)
    || (decision && !matchesRef(decision.packet, packet.packetId, packet.digest))) {
    return result('PACKET_MISMATCH');
  }
  if (decision && !matchesRef(decision.request, request.requestId, request.digest)) {
    return result('REQUEST_MISMATCH');
  }
  if (!packet.profileRefs.includes(request.profile.id)
    || !isDeepStrictEqual(readback?.supportedProfile, request.profile)) return result('PROFILE_UNSUPPORTED');
  if (!matchesRef(readback.proposal?.packet ?? {}, packet.packetId, packet.digest)
    || !isDeepStrictEqual(readback.proposal.profile, request.profile)
    || !isDeepStrictEqual(readback.proposal.action, request.proposedAction)
    || !sameScope(packet.requestedScope, request.requestedScope)) return result('PROPOSAL_MISMATCH');
  if (!matchesRef(readback.currentRequest ?? {}, request.requestId, request.digest)) {
    return result('REQUEST_NOT_CURRENT');
  }

  // Schema timestamps are fixed-width UTC milliseconds; validate the
  // independent clock with the same representation before comparing.
  const { now } = readback;
  if (typeof now !== 'string' || !Number.isFinite(Date.parse(now))
    || new Date(now).toISOString() !== now || now.length !== 24) return result('TIME_UNAVAILABLE');
  if (request.createdAt >= request.expiresAt || request.createdAt > now) return result('REQUEST_INVALID_TIME');
  if (!decision) return result(now < request.expiresAt ? 'AWAITING_DECISION' : 'REQUEST_EXPIRED');
  if (decision.createdAt < request.createdAt || decision.createdAt >= request.expiresAt
    || decision.createdAt > now) return result('DECISION_OUTSIDE_REQUEST_WINDOW');
  const act = readback.humanAct;
  if (!act || act.actorId !== decision.actor.id || act.authEventRef !== decision.actor.authEventRef
    || !matchesRef(act.decision ?? {}, decision.decisionId, decision.digest)) {
    return result('HUMAN_ACT_UNVERIFIED');
  }
  if (decision.response.kind !== 'approve') return result(decision.response.kind);
  if (!sameScope(request.requestedScope, decision.response.approvedScope)) return result('SCOPE_MISMATCH');
  const authority = readback.approverAuthority;
  if (!authority || authority.actorId !== decision.actor.id
    || !matchesRef(authority.request ?? {}, request.requestId, request.digest)) {
    return result('APPROVER_AUTHORITY_UNVERIFIED');
  }
  if (now >= decision.response.expiresAt) return result('APPROVAL_EXPIRED');
  const status = readback.approvalStatus;
  if (!status || !matchesRef(status.decision ?? {}, decision.decisionId, decision.digest)) {
    return result('APPROVAL_STATUS_UNVERIFIED');
  }
  if (status.state === 'revoked') return result('APPROVAL_REVOKED');
  if (status.state === 'consumed') return result('APPROVAL_CONSUMED');
  if (status.state !== 'unused') return result('APPROVAL_STATUS_UNVERIFIED');
  return result('APPROVAL_ELIGIBLE', true);
}
