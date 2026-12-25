# Proposed v0.4 stop response

This standalone draft addresses [#52](https://github.com/joefeser/hacp/issues/52).
Both variants describe an attempted continuation refused before successor
start. They share a stop record because they use the same producer, verifier
and audit path in the proposed model. A pending request has no attempted
invocation and emits no stop.

| Decision basis | Required evidence |
| --- | --- |
| `{"kind":"absent"}` | Attempt readback explicitly reports that no successor decision was presented. The stop reason is `MISSING_AUTHORITY`. |
| `{"kind":"present","decision":{"id":"...","digest":{...}}}` | Attempt readback supplies the decision actually presented. The stop binds its exact ID and digest, including when that decision was insufficient. |

In both cases `packet` binds the exact attempted packet by ID and digest.
`successorInvocationId` identifies the refused attempt. Supply attempt
readback to the verifier from a source independent of the stop assertion.
The example verifier takes explicit `decisionReadback` in the attempt
context: `{ kind: 'absent' }` for observed absence or
`{ kind: 'present', decision }` for observed presence. Null, omitted or
structurally invalid readback produces `STOP_READBACK_UNAVAILABLE`.
Readback that contradicts the stop produces `STOP_DECISION_BASIS_MISMATCH`.
A supplied decision can be insufficient or refer to the wrong packet. Its
identity is retained as evidence of what was presented. The verifier checks
shape, digests and consistency with supplied readback. Authenticity of the
readback and proof of no execution require separate evidence.

Encoding a refusal after an unusable artifact was presented remains an
open contract question. An absent basis represents observed absence.
A present basis requires a reference to a schema-valid decision with a
matching digest.

The draft uses existing v0.3 task packet and decision references. Readers
route by schema version and record kind. The stop digest uses SHA-256 over
the UTF-8 RFC 8785 serialization of `{domain, record}`, with domain
`io.hacp.stop-response.v0.4-candidate` and the top-level digest excluded
from `record`. v0.3 stops remain readable under their original contract.
Conversion requires independent evidence of the exact packet, decision
revision and attempt. A historical identity-only decision ID is insufficient
for automatic conversion.

Run `npm run hacp:v04-stop-draft` for both branches and the negative controls.
The separate `npm run hacp:issue-52` probe exercises waiting, refusal,
admission and result acceptance.

Run `npm run hacp:v04-stop-interworking` with Node.js and `python3` to
exercise the synthetic wire exchange. The Python example emits a stop on
stdout, including its own digest. The Node consumer parses those bytes and
validates the record against the original attempt input. The emitter uses
only Python's standard library and a restricted canonical JSON subset.
The example accepts synthetic refusal facts as inputs. WITS and Who-Decides
still need to demonstrate exchange from their native attempt records.

To replay an emitted stop against independently exported attempt readback:

```sh
node scripts/check-v04-stop-exchange.mjs STOP.json ATTEMPT-READBACK.json
```

The command returns JSON diagnostics and exits with 0 for a valid pair, 1
for a rejected pair, or 2 for invalid input files or usage. Keep the two
exports separate and retain their source revision and file hashes with the
result.
