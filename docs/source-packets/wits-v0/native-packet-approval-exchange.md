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
