# Native packet approval exchange

Status: local proof in progress for [HACP #73](https://github.com/joefeser/hacp/issues/73).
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
