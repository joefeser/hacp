# Pre-execution approval of a proposed packet

Status: v0.3 gap reproduced. Candidate request shape proposed for review.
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
