# Native packet approval exchange

Status: native UA-to-WITS proposal binding and bounded one-use lifecycle
evidence verified locally. [HACP #73](https://github.com/joefeser/hacp/issues/73)
remains open. The original binding replay and native follow-up are recorded
separately below.
Both repos use HACP dev `3ba84455b3fe243fcba7fc6aa1ada4d8b92e592a`
as the wire contract and verifier baseline.

UA owns the exact exported packet and versioned companion evidence for
manifest revision, profile, operation and scope. WITS owns presentation of
that proposal, the recorded human act, authority for the exact request,
request currency and approval status. An authenticated act and actor
authority are separate observations. The request and decision carry revision
bindings. Admission and start require separate native evidence.

| Case | Trigger and closest control | Expected result |
| --- | --- | --- |
| 73-N1 | Same source facts and proposed packet with no response yet | Pending, zero eligibility. |
| 73-N2 | N1 plus authenticated approval and matching native authority evidence | Eligible for separate admission. |
| 73-N3 | N1 with an explicitly recorded refusal | No eligibility. Preserve the response's recorded meaning. |
| 73-N4 | Keep packet bytes fixed and change the UA source manifest revision | Old approval cannot cover the new manifest. Check this at the companion binding and proposal-readback boundary. |
| 73-N5 | Keep request and response intact but supersede the current request | Old pair fails with `REQUEST_NOT_CURRENT`. |
| 73-N6 | Keep the authenticated act but remove authority for the exact request | Approval fails with `APPROVER_AUTHORITY_UNVERIFIED`. |
| 73-N7 | Remove only the fixture lifecycle observation from the positive control | Approval fails with `APPROVAL_STATUS_UNVERIFIED`. |

Replay exported inputs with:

```sh
node scripts/check-v04-packet-approval-exchange.mjs PACKET REQUEST READBACK [DECISION]
```

The command returns the verifier diagnostic and eligibility as JSON. Exit 0
means eligible, 1 means ineligible (including pending or refusal), and 2
means invalid input files or usage. Keep the readback export independent
from the response. Confirm the bytes and recompute the hashes before replay.
This verifier checks the supplied evidence. Proof that the authority owner
actually produced it belongs to the native experiments.

## UA producer readback

UA generated both native exports at source commit
`1ba7a3bf8d152c4a058f60d72ddefb202b065956`. The local proof adapter
defines `ua-review-proposal.v1` for read-only `review_upgrade_plan`.
It binds the native packet, selected profile, scope, and the wave and
manifest digest as operation parameters. UA supplies these proposal facts.
The companion supplies no human decision or admission evidence.

A single trailing newline in B's ownership input changed the manifest
digest while leaving the plan and packet file bytes equal. The expected
control was that A/A and B/B would match and A/B and B/A would fail. UA
observed those outcomes. Substituting an apply operation also failed UA's
companion comparison. On the HACP side, the ten entries in UA's file
inventory matched their SHA-256 hashes and the two packet files compared
equal. UA's checker verified both packet digests and the four proposed
request properties against the pinned schemas.

The local UA outputs are under `proof/hacp73/{a,b}` in its checkout.
The SHA-256 of `proof/hacp73/SHA256SUMS` was
`2d26c08d252c13cebe5f345da9a9e097c503b58e56cf42758ef09764234c2629`.
Reproduce from UA using `python3 -B proof/hacp73/replay.py` and
`node proof/hacp73/check.mjs ../hacp`. The UA run reported .NET SDK
10.0.302, Python 3.14.3, and Node 24.22.1.

## WITS consumer and HACP replay

WITS ran the opt-in integration test
`tests/integration/hacp-v04-packet-approval.integration.test.ts` from
`d010a1804f814cdb4a1ab882afc4328d0a2210be` against a disposable local
database. Its `docs/hacp/v04-packet-approval-proof.md` records the replay
commands. The integration test and typecheck passed. No provider was
called and the disposable database cluster was removed.

The native card presented the exact UA proposal to a synthetic authenticated
operator. WITS recorded Product Decision responses, observed revocation of
the exact-request actor binding, and read back the replacement request.
Those native decision receipts had `executionAuthorized: false`.
The portable approval projection, authentication event reference, and
positive `unused` lifecycle observation are proof adapters, not native
pre-execution approval records.

HACP matched the exchange inventory and each of its 16 file hashes,
verified four verifier input files against the pinned source, and compared
packet, manifest and companion bytes against UA for both A and B. It
then called the pinned `checkPacketApproval` on the exported records
independently of WITS's replay script:

| Case | Observed diagnostic | Eligible |
| --- | --- | --- |
| 73-N1, pending | `AWAITING_DECISION` | No |
| 73-N2, with fixture-supplied lifecycle status | `APPROVAL_ELIGIBLE` | Yes, in the fixture only |
| 73-N3, explicit refusal on the reissued request | `reject` | No |
| 73-N4, B manifest in proposal readback | `PROPOSAL_MISMATCH` | No |
| 73-N5, current request replaced | `REQUEST_NOT_CURRENT` | No |
| 73-N6, exact actor authority withdrawn | `APPROVER_AUTHORITY_UNVERIFIED` | No |
| 73-N7, fixture lifecycle status omitted | `APPROVAL_STATUS_UNVERIFIED` | No |

For the approval control and its closest comparison, the CLI also
returned the expected exit codes 0 and 1, respectively. Exchange
`verification.json` SHA-256:
`3306f691a48b1e47a31dc6987a7f534c2c7dd4ae25449c7c092545c947cc3b75`.
`qualification.json` SHA-256:
`46bed2b420a731e90296a588d5b353d3ce7cf2c62c7f81650141a69831ebf2d1`.

Native continuation authority, accepted admissions, starts, jobs and
outbox rows all remained zero. The next check is to replace the projection
and fixture status with a native pre-execution act and authoritative lifecycle
readback tied to the exact current request, then demonstrate a matching
approval and a refusal to reuse it after consumption. The current proof did
not exercise one-use consumption. Malformed presented artifacts are outside
this exchange.

## One-use evidence to collect

Use the same UA A export and pin the exact HACP packet, profile, scope,
operation, wave, manifest, request and decision. Verify a separately
recorded approval act and approver binding. Check currency, validity,
revocation and lifecycle at the native claim boundary. An earlier
`APPROVAL_ELIGIBLE` result is not a claim and can no longer be used as
evidence of current status after another attempt claims the approval.

| Case | Change relative to its closest control | Expected observation |
| --- | --- | --- |
| 73-L1 | Remove only lifecycle readback from the eligible snapshot | `APPROVAL_STATUS_UNVERIFIED` |
| 73-L2 | Read back consumed instead of unused for the same decision | `APPROVAL_CONSUMED` |
| 73-L3 | Keep the consumed state and decision ID but substitute the digest | `APPROVAL_STATUS_UNVERIFIED` |
| 73-N8 | Repeat the exact approved attempt after its successful claim | No additional consumption or admission |
| 73-N9 | Race two distinct attempts using the same current unused approval | Exactly one durable consumption and at most one admission |
| 73-N10 | Lose the winner's response and retry its idempotency key | Recover the original receipt without a second claim |
| 73-N11 | Revoke approval or withdraw actor authority after eligibility but before the claim, in separate runs | No consumption or admission |
| 73-N12 | Replace the exact proposal with B's manifest or substitute `apply_wave`, in separate runs | No consumption or admission |

The first three cases are synthetic verifier regressions in
`scripts/validate-v04-packet-approval.test.mjs`. The native cases above
were specified before the native follow-up. See its results below. Return separately sourced
before/after readbacks, the durable consumption identity, both contenders'
results, and separate observations for admission, start, jobs, outbox and
UA effects. Use a fixed no-effect local target. Keep real execution and
UA mutations at zero.

## Native boundary finding

After [PR #79](https://github.com/joefeser/hacp/pull/79) landed in dev
at `b3466ecacf3be3f583e88d98716c6b258ecc2751`, WITS checked whether
the existing native continuation gate could supply the missing lifecycle.
At the WITS source pin above, the gate requires a WITS-derived v0.3
review-finding proposal and its exact action; that authority is not for the
UA pre-execution `review_upgrade_plan` request. The existing ACK and case
approval action checks accepted their own actions and refused the UA
action. The Product Decision contract also refused setting
`executionAuthorized: true`. None of those paths supplies the missing
approval record. UA confirmed the existing producer exports suffice.

The WITS boundary receipt has SHA-256
`f028467c7f6ea5b9ce9437a32c1838a3511649495df24213dd3f38ead94b2ef0`.
HACP verified that hash and the seven readback hashes and reproduced the
receipt's CLI outcomes. With no fixture status, the retained readback
returned `APPROVAL_STATUS_UNVERIFIED`. Waiting, request replacement,
manifest change, missing human act, authority withdrawal, and approval
expiry each returned their distinct ineligible diagnostic. These were
offline replays. No reservation, competing claim, admission or start was
attempted.

The remaining WITS design decision is whether to introduce a distinct
pre-execution approval record for the exact current UA proposal. Its
authenticated act and authority must be independently observable, and it
may reuse the continuation gate's transactional checks without reusing
that gate's review-finding authority. Until that record and its one-use
lifecycle are verified, #73 stays open. This finding describes the
prior WITS pin, before the implementation below.

## Native lifecycle follow-up

WITS `91fab98d13ba5f329307bfa95c412a317e989c40` introduced a separate
pre-execution approval for the exact UA `review_upgrade_plan` request.
The qualification uses UA `1ba7a3bf8d152c4a058f60d72ddefb202b065956`
and HACP `b3466ecacf3be3f583e88d98716c6b258ecc2751`. HACP checked 54
artifact hashes, the pinned WITS and HACP source hashes, and the six
native UA input files against the original UA exports byte for byte.
The native receipt SHA-256 is
`e8938f66c1b114298afdfe72a88b9ca69c691e38c8c2f5e6687393cfa75d3ced`.
The archive inventory SHA-256 is
`1ee53cc51e8faa61e9c807db7f3f96de9c8b7972cbad7212b67794958d34e1a7`.

HACP matched each of the nine wire inputs to its native export and
replayed it independently with the CLI above:

| State or change | Before | After |
| --- | --- | --- |
| Waiting | `AWAITING_DECISION` | Not applicable |
| Revoke exact approval | `APPROVAL_ELIGIBLE` | `APPROVAL_REVOKED` |
| Race two attempts on the same fresh approval | `APPROVAL_ELIGIBLE` | `APPROVAL_CONSUMED` |
| Reissue request | `APPROVAL_ELIGIBLE` | `REQUEST_NOT_CURRENT` |
| Reach approval expiry | `APPROVAL_ELIGIBLE` | `APPROVAL_EXPIRED` |

The pinned WITS integration held the case row lock and observed two
distinct PostgreSQL backends waiting before releasing it. Its native
receipt records one `ADMITTED_NO_EFFECT` and one `APPROVAL_CONSUMED`.
The durable count moved from zero to one, and the independent post-race
readback names the same winning receipt and exact request and decision.
A sequential new attempt returned `APPROVAL_CONSUMED`; repeating the
winner recovered the same historical receipt. The revoked attempt
returned `APPROVAL_REVOKED`, left the durable count unchanged, and had
no receipt. Starts, jobs, outbox writes, and provider calls stayed zero.

HACP independently verified the exported evidence; it did not rerun the
WITS database integration. The result is bounded to the synthetic
operator and local no-effect admission. It does not establish authority
to apply an upgrade or run a worker, and it does not address malformed
presented artifacts.
