# Native no-decision stop exchange

Scope: [HACP #52](https://github.com/joefeser/hacp/issues/52), pinned to
`fceeb6c67503d0a16f77ccb65bb24db8eaefb9f5` for both producers. The
[standalone draft](../../../schemas/v0.4-candidate/README.md) defines the
stop record. The synthetic Python-to-Node exchange is the baseline.

Each producer supplies a stop from a native refused attempt and separate
readback from that attempt. Export public-safe synthetic records only.
Retain source revision, runtime and test command, hashes of exported bytes,
observed native admission and start counts, and the verifier result.

| Case | Trigger and control | Expected outcome |
| --- | --- | --- |
| 52-N1 | Actual attempt with no successor decision. N2 changes the approval only. | Refusal, absent basis, zero native admissions and starts. |
| 52-N2 | A current, authenticated decision approves the exact successor. | One authorized local admission. Record observed starts separately. |
| 52-N3 | Same pending state as N1, before any continuation attempt. | Waiting state without a stop or accepted admission. |
| 52-N4 | Result accepted while successor approval remains absent. | Acceptance leaves successor authority absent. |
| 52-N5 | An actual attempt with a validly encoded but insufficient decision, where supported. | Present basis binds the decision actually presented. Zero accepted admissions and starts. |
| 52-N6 | Verify N1 with unavailable readback or readback describing another packet, invocation or decision. | The verifier rejects each conflicting pair. |

Use each producer's original attempt readback when replaying its stop.
Compare with the other implementation only where the consumer actually reads
the wire record. Record the specific direction exercised. A passing HACP
schema and reference check demonstrates consistency with supplied readback.
Native runtime evidence establishes the observed start and admission counts.

An unusable presented artifact remains a separate contract question. This
experiment covers observed absence and an intact, independently referenced
decision. The full-release bidirectional gate remains tracked separately.
