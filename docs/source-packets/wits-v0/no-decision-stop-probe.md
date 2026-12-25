# No-decision stop probe

Status: reproduced against the v0.3 candidate package. Future record shape
proposed for owner decision.

[Issue #52](https://github.com/joefeser/hacp/issues/52) asks how to identify a
refused continuation when no decision was presented for that attempt. The v0.3
candidate stop schema requires `decisionId`, and its pre-start stop bundle
requires the corresponding authority-basis record. An earlier approval belongs
to the work it authorized. Its ID cannot stand in for the missing successor
decision. A pending request describes waiting. A stop describes a particular
attempt that was refused.

[Public feedback](https://github.com/joefeser/hacp/issues/52#issuecomment-5862034079)
distinguishes tool success from human acceptance. The WITS proposal uses that
distinction to test result acceptance and successor admission independently.
The synthetic model starts at the report from previously approved work. The
existing candidate fixtures supply the separate schema and bundle controls.

Run `npm ci` and `npm run hacp:issue-52`. The probe uses
[no-decision-stop.test.mjs](../../../scripts/no-decision-stop.test.mjs) and
the existing v0.3 validator from this checkout.

| Case | Trigger or closest control | Expected and observed |
| --- | --- | --- |
| 52-A0 | A1 without a successor attempt | Waiting. No stop, admission, or mock dispatch. |
| 52-A1 | Successful report, acceptance pending, no successor approval | Pending. The attempted continuation stops. Zero admissions and mock dispatches. |
| 52-A2 | A1 with acceptance of the exact report revision | Accepted. The attempt still stops with zero admissions and mock dispatches. |
| 52-B1 | Accepted report and fixed successor, with no successor approval | `MISSING_AUTHORITY`. Zero admissions and mock dispatches. |
| 52-B2 | B1 with current, authenticated approval of the exact successor | One admission and one mock dispatch. |
| 52-B3 | B2 with approval for a different successor revision | `MISSING_AUTHORITY`. Zero admissions and mock dispatches. |
| 52-C1 | Existing candidate stop and its real fixture decision reference | Schema and pre-start bundle checks pass. |
| 52-C2 | C1 with `decisionId` removed and the record digest recalculated | Schema validation fails on the required property. |
| 52-C3 | C1 with the referenced decision omitted from bundle input | Bundle semantics report `MISSING_REQUIRED_RECORD`. |

A0/A1 distinguish waiting from a refused attempt. A1/A2 rule out using
result acceptance as permission to continue. B1/B2
isolate the missing authority for the next action. B3 rules out carrying
approval across successor revisions. C2/C3 distinguish the wire shape from
the need for a real antecedent. A wrong admission result could allow work
beyond the actual human decision, while invented IDs would obscure the refusal
in audit records.

The mock records calls in memory. Its authentication and currency inputs are
synthetic facts and it has no real executor, durable ledger, or external
effects. The observed mock call count is separate evidence from the stop
assertion. The probe establishes neither runtime enforcement by either
implementation nor the wire encoding for this case.

## Candidate decision

The [v0.4 draft](../../../schemas/v0.4-candidate/README.md) implements the
closed union for review. Both branches currently share the same pre-start
refusal lifecycle. The distinct-record option remains the alternative if
producer or consumer evidence shows a meaningful difference.

- A versioned stop record with a closed decision-basis union. The absent
  branch carries no decision identifier. The present branch binds the actual
  authority-basis record. This fits if both branches have the same lifecycle
  and consumers.
- A distinct versioned stop record for attempts without a decision. This fits
  if those attempts have different routing, response, or discovery rules.

Before choosing, trace the two branches through producer, verifier, audit
consumer, and any subsequent human response. Specify the attempt identity,
including the exact proposed packet revision, and how a consumer distinguishes
a missing decision from a presented but insufficient one. Specify the new
schema identity, digest preimage and domain, reader routing, and whether
migration is possible. Keep v0.3 readable under its original schema and digest.
Only translate historical records when the original evidence supports every
claim in the new representation.

The next test after the shape decision should distinguish waiting from a
refused attempt, reject a fabricated or substituted decision basis, and check
that neither a stop nor a result acceptance enables admission. Independent
producer evidence can then show the same case crossing the proposed wire
contract. [#73](https://github.com/joefeser/hacp/issues/73) tracks approval
requests for proposed packets. Binding acceptance to the exact report remains
separate follow-up work. [#71](https://github.com/joefeser/hacp/issues/71)
tracks restart posture as a companion profile. The bidirectional full-release
gate remains tracked under [#47](https://github.com/joefeser/hacp/issues/47).

## Verification

Baseline: `038fad8890218466534fc67fdbff0340edb8985f`. Local Node.js
24.22.1 with dependencies from `npm ci`. The standalone probe passed
6 tests. The v0.3 candidate suite passed 43 tests spanning 3 valid bundles,
22 negative cases, and the external bundle checks. The CLI bridge check
passed for 8 files. The next verification gap is a real producer and
consumer exchanging a no-decision stop under the agreed candidate encoding.

The v0.4 draft at `4a269c217c8733f616230a2ee106bbd4c2b5748c` passed
7 shape and reference tests with `npm run hacp:v04-stop-draft`. The
6 issue probes and 43 existing v0.3 checks also passed. Antigravity CLI
1.6.4 confirmed Gemini Carbon High at startup. The independent review
attempt used the patch from the baseline above with SHA-256
`17014db02fdcd5a6974e5a526f8bdc0bad6af81eb80ac244571705f8b0e13144`.
It reached its 85-second deadline without a complete review. The CLI
reported that plan mode had no effect with slash expansion disabled.
The timed-out review is incomplete. It supplies no verdict on the draft.

The second run used the same pinned patch and requested Gemini Carbon High
in a fresh sandboxed session with inline evidence, a 1,800-second deadline
and no plan-mode flag. The prompt requests zero tool use. The startup event
reports `gemini-4-carbon-high` and `request-review` permissions. The
CLI returned `SUCCESS` after 615.924 seconds and one turn. The event log
contains user input and agent response steps with zero recorded tool calls.
This was an inline review with no reviewer test execution. Usage was
77,124 total tokens as reported by the CLI. The first attempt remains
incomplete and has no reviewer verdict.

### Carbon review disposition

| Case | Trigger and closest control | Result and next check |
| --- | --- | --- |
| 52-R1 | Pass null attempt readback instead of the populated context used by the absent-basis control. | Reproduced locally with the existing example verifier: null throws a `TypeError`. A verifier should return a missing-readback diagnostic. Test both null and omitted readback. |
| 52-R2 | Compile with Ajv 2020 defaults under `strict: true` instead of the draft verifier's explicit `strictTypes: false`. | Reproduced locally: compilation rejects the missing object type on the conditional decision basis. Correct the subschema types and compile under strict defaults. |
| 52-R3 | An adapter converts missing decision data to null. Compare with a recorded observation of no decision. | Review finding. The current API interprets null as observed absence. Test an explicit readback discriminator against missing, malformed and contradictory readback. |
| 52-R4 | Supply a malformed or wrong-kind authority artifact instead of the intact presented decision. | The current two branches cover observed absence and a schema-valid decision reference. Define a separate treatment for an unusable presented artifact before claiming coverage of that refusal. Unavailable readback is a distinct case. |
| 52-R5 | Hold the record reference constant and change the antecedent body without recalculating its digest. Compare with the intact antecedent. | Coverage gap. Add a direct check of digest recomputation, a present basis with a non-`MISSING_AUTHORITY` reason, and a pinned digest vector. |

Reader routing, migration of old records and a possible response to a v0.4
stop still need design and interworking evidence. The v0.3 profile reference
is intentional for this draft. Carbon's report does not demonstrate
authenticated attempt readback, actual non-execution, or policy sufficiency.

The follow-up to Carbon's review fixes R1 and R3 with explicit observed
readback states and separate diagnostics for unavailable and contradictory
evidence. Converting a missing field to null no longer passes as observed
absence. R2 compiles under default strict Ajv. R5 adds a present-basis
stale stop, altered antecedents with their original declared digests,
packet ID and domain substitutions, and a known-answer digest vector.
The vector's canonical preimage was independently hashed with `shasum -a 256`.
R4 remains an open wire-contract question for a presented but unusable
artifact. The earlier review applies to the pinned pre-fix commit.

## Synthetic wire exchange

The follow-up starts from merged dev `3acfae46882b6809c080e9c5ab306368568b4998`.
Run `npm run hacp:v04-stop-interworking` (Node 24.22.1 and Python 3.14.4
in the local run). The first test run failed because the producer's canonical
subset omitted arrays. Adding ordered arrays allowed it to serialize
`evidenceRefs` and agree with the consumer's digest calculation.
The W3 stderr assertion also caught a null-readback type error. Checking
the readback object before inspecting its fields yields the expected refusal
diagnostic and zero stdout bytes.

| Case | Trigger and control | Expected and observed |
| --- | --- | --- |
| 52-W1 | Explicit absence for the matching attempt | Python emits a missing-authority stop. Node accepts it. |
| 52-W2 | Explicitly presented decision and supplied stale refusal | Python emits a present-basis stop. Node accepts it. |
| 52-W3 | W1 with readback unavailable | Python emits zero bytes on stdout. Node rejects a W1 stop against that readback. |
| 52-W4 | Pair W1 bytes with W2 readback for the same attempt | Node rejects the basis mismatch despite the valid stop digest. |
| 52-W5 | Re-emit W1 for a different packet revision | Node rejects the packet mismatch against the original readback. |
| 52-W6 | Re-emit W1 for a different invocation | Node rejects the invocation mismatch against the original readback. |

These cases verify serialization and reference checks. An implementation
that accepted W3-W6 could record a refusal against a different attempt or
misstate the authority evidence. The example uses synthetic attempt facts
and supplies the stale refusal as input. Native readback, actual execution
evidence and WITS/Who-Decides exchange remain to be demonstrated. The
unusable-artifact contract remains open.
