# Pre-execution approval of a proposed packet

Status: v0.3 gap reproduced. v0.4 request and decision drafts are ready for
consumer review.
Source: [HACP #73](https://github.com/joefeser/hacp/issues/73).

UA can export a proposed v0.3 candidate task packet before WITS has ever
attempted the work. In that state the human can be asked to approve the
exact proposal. There is no review finding or stop to cite.

The v0.1 draft human decision gate names `approve_next_packet`. That is a
historical vocabulary precedent. The v0.3 candidate human-decision schema
requires a digest-bound `decisionRequest`, and its closed request
reference permits only `review_finding` and `stop_response`. Neither
describes an ordinary first request. A producer would misstate the
antecedent by inventing either one.

Run `node --test scripts/proposed-packet-approval.test.mjs` at HACP
baseline `570010db442149be1339bf79f15c1abe742757d7` with this patch.
The executable cases use the existing v0.3 package and regenerate the
decision digest after each mutation.

| Case | Trigger and closest control | Expected and observed |
| --- | --- | --- |
| 73-A1 | Existing decision cites the review finding in the success bundle. | Decision shape passes. |
| 73-A2 | A1 with the exact packet ID and digest in a `task_packet` request reference. | Request-kind enumeration rejects the record. |
| 73-A3 | A1 with its request reference omitted. | The required-field check rejects the record. |

These cases demonstrate the wire gap. Accepting A2 under v0.3 would widen
an existing closed vocabulary. Accepting A3 would lose the request binding.

## Proposed candidate direction

Give the pre-execution question its own closed, versioned request record.
A packet reference alone does not distinguish two requests for the same
packet, including an expired request followed by a fresh one. A request
binds its own identity and revision, the exact proposed packet ID and digest,
the requested profile ID and version, and a bounded validity window.
The contemplated v0.4 decision references that request and packet by ID
and digest. Existing v0.3 findings, stops and human decisions keep their
own schema identities and meanings.

An approval covers only the exact operation and scope verified by the
selected profile. A producer can retain structured operation or gate
metadata in a versioned companion contract. Treat prose stop conditions as
descriptions. A future portable binding needs evidence from both producer
and consumer before adding it to the base record. Reject, defer, and
clarification produce distinct human responses without approval, scope
grants, or admission. A changed proposal requires a fresh request and act.

Request expiry belongs to the request validity window. Approval validity
and revocation require current readback from the authority owner. The
verifier resolves the authenticated human act and checks the actor,
request, packet and exact scope against that evidence. Request or decision
shape and digest checks establish consistency. Admission and one-use
consumption belong to a separate verifier and ledger before any start.
Result acceptance and its report revision binding are separate work.

## Acceptance plan

Use one synthetic proposed packet with no preceding attempt. Hold the
request fixed while varying approve, reject, defer and clarification.
Verify only approval can become eligible for separate admission. For each
negative case change one fact from the exact approved control: packet
revision, request revision or expiry, profile version, authenticated actor
or authority binding, approval revocation, or consumption state. Require
the verifier to refuse admission and record the reason. Add the closest
control for a fresh request on the same packet and one for a complete
request coupled with no human response. Neither pending case emits a stop.
The native evidence should record admission and start separately.

Open contract decisions: exact request and decision shapes and digest
domains, the profile boundary for structured action bindings, and the
trusted readback interface used by WITS and UA. These cases and the proposal
do not establish that the new encoding works across implementations yet.

## Draft and fixtures

The closed `packet_approval_request` and `packet_approval_decision` schemas
live under `schemas/v0.4-candidate/`. Each uses a distinct proposed digest
domain of the form `io.hacp.packet-approval-<kind>.v0.4-candidate`.
Compute SHA-256 over the RFC 8785 serialization of `{domain, record}`
with the top-level digest omitted from the record. The nested packet and
request references retain their digests. Request ID and digest together
identify the exact request revision. The proposed action currently uses a
profile-owned operation identifier and string-valued parameters.

The example verifier uses fixed UTC millisecond timestamps and half-open
validity windows. A decision must occur during the request window. Approval
has a separate expiry and an independently observed unused, revoked, or
consumed state for the exact decision. The synthetic human-act readback
binds the actor and authentication event to the full decision digest.
The consumer is responsible for trusted provenance of those observations.
The packet must declare the requested profile ID in `profileRefs`. The
trusted proposal readback independently binds its version and action.
The verifier only returns eligibility. Atomic consumption and start
remain downstream concerns.

Run `node --test scripts/validate-v04-packet-approval.test.mjs` with the
committed JSON examples. B1–B5 compare approval, waiting, rejection,
deferral, and clarification. C1–C10 isolate changed packet, reissued
request, unsupported profile, changed operation parameters, actor and
decision-evidence substitutions, revocation, prior consumption, approval
expiry, and a response at the request deadline.

## Consumer review results

WITS and UA independently reviewed HACP `de7b63d51f878f2b040dbb6a87df339f17dc46e2`
against the same diff SHA-256
`40791e387003ccc3063c079d74292764626d5909a87fc462594b5e9d89503167`.
WITS inspected `be68698b2e380c0b4e50dae9f92698942a781a25` and UA inspected
`1ba7a3bf8d152c4a058f60d72ddefb202b065956`. Both were source reviews.

| Review case | Closest control and disposition |
| --- | --- |
| UA-73-02 / WITS profile binding | Keep the packet fixed and substitute another supported profile. The verifier now requires trusted readback binding the exact packet to both the profile and proposed action. A supported but unbound substitution and unavailable proposal readback fail. |
| UA-73-04 / WITS authority | Preserve the authenticated act and change only the authority actor. The verifier now also requires separate authority readback for the same actor and exact request digest, which binds operation and scope. The substituted actor fails. |
| UA-73-05 / WITS reissue | The original replay check paired an old decision with a new request. The follow-up also replays the intact old pair after the owner selects a new request. It fails `REQUEST_NOT_CURRENT`. A fresh approval on the current request passes. |
| UA-73-06 | Keep the approval valid at the request deadline. A decision made within the original window can remain eligible while the request remains current. A still-pending request expires at that deadline. |
| UA-73-01/03 | UA's current packet export supplies wave facts and prose gates. A synthetic operation label does not prove a UA execution mapping. Hold the packet fixed and vary the operation or source manifest revision. Native qualification needs a versioned UA companion binding for the action and manifest, plus fresh request evidence when its bound inputs change. |
| WITS response mapping | Match recorded intent, including approval of an option that declines the proposal, against explicit endorsement of the operation. Preserve recorded denial, scheduled deferral, or explicit clarification according to its source meaning. A generic Product Decision approval or investigation state alone supplies no continuation authority or clarification response. |
| UA-73-07 / WITS consumption | Two contenders may observe unused approval. The native ledger must enforce a single claim atomically and retain separate start observations. The current code checks a single snapshot and leaves that proof open. |

The request issuer must supply the real validity window. The committed
fixtures reuse v0.3 packet bytes solely as a schema-compatible antecedent.
A native proof should start with a genuine pre-attempt packet. The
synthetic readback objects exercise the consumer interface; neither
review established a native producer mapping for these new record kinds.
The follow-up passed 14 draft tests and the 3 v0.3 gap probes under Node
24.22.1 with the existing lockfile dependencies.
