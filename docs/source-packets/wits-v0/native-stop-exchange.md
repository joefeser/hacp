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

## Verified local results

| Producer | Source commit | Observed refusal cases | Exact approval control |
| --- | --- | --- | --- |
| WITS | `cbea2b4029e996d7d8c48c83317f59602474440b` | Absent approval and presented revoked approval both recorded 0 admissions and 0 start rows. | 1 admission and 1 local start row. |
| Who-Decides | `27cdba6ec65054260ba7155e84696992ebcf238e` | Absent approval and approval for a different successor both recorded 0 accepted claims and 0 starts. | 1 accepted claim, 1 admitted start and 1 fixed local result. |

Waiting and report acceptance did not create a successor attempt in the
native controls. Both projects replayed the other's two exact synthetic
stop/readback pairs with the same pinned HACP verifier. Both directions
returned empty diagnostics. These receipts show exchange through the shared
offline verifier. Deployment, external effects, and full-release
interoperation are separate claims.

| Consumer receipt | SHA-256 |
| --- | --- |
| Who-Decides consuming WITS | `8acadf5c8ede1e5c39fbe880fb3215db4f46cfed7ec48a45b46826125c27479d` |
| WITS consuming Who-Decides | `6c6e9734db148b94597984b3cc1844f5455d71606c619caaa0a2449757b80fd1` |

Use the Who-Decides `docs/contracts/hacp-v04-stop-exchange/fixtures`
manifest and the WITS run's `verification.json` to verify the source file
hashes. WITS reproduction instructions are in `docs/hacp/v04-stop-exchange.md`
at its pinned commit. The two native commits and receipts are local.

The HACP replay verified both producer file lists against their hashes and
matched 13 outcomes: four accepted pairs and nine rejected readback pairs.
Rejections cover unavailable evidence, decision-basis contradiction, packet
substitution, and invocation substitution. The standalone replay command
also passed command-line smoke checks for exit codes 0, 1, and 2.
