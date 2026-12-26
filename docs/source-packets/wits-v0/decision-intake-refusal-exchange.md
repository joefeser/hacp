# Decision intake refusal evidence (#81)

Local candidate evidence. The source baseline is HACP dev
`d6d0ab23b243dd38c0fc69994e0ee0461fb78796`. Both native lanes
received the same frozen verifier pin `06e28bcbcf1b838526c00af22f4873483ba70c71`.
The [contract](../../../schemas/v0.4-candidate/decision-intake-refusal.md)
defines one additional record and leaves the existing schemas and
digests intact. This is not release qualification.

## Local verifier regression

With the packet and invocation held fixed, absent and intact-but-insufficient
records still validate via the old CLI and contradict an unusable intake
refusal. Parse, schema and digest failures have separate synthetic controls.
Each accepts the matching refusal and rejects routing it to the legacy
verifier. Missing evidence, incompatible observation, wrong packet or
invocation, prohibited fields, and a changed seal have separate checks.
The intake probe generates the synthetic bytes in-process and exports no
artifact bytes, parser errors, or unverified decision identity.

On Node 24.22.1, `node --test --test-reporter=tap scripts/*.test.mjs`
passed 123/123, `npm run hacp:v03-candidate` passed the vector check and
43/43 tests, and `npm run hacp:cli-bridge-examples` passed eight examples.
`git diff --check origin/dev...HEAD` was clean; the schema, fixture and
verifier diff for the original stop formats was empty.

## Who-Decides

Who-Decides source `4041f230ca72020aeb33a30e54d19d28dffdfc67`.
All attempts used the same packet and invocation in isolated SQLite
stores. HACP verified the evidence inventory (SHA-256
`6e2b8800515401cea8d01146e874625a62e983219870ef0a302f57f7baa269b7`),
ran the pinned CLIs on all five pairs, and reran the producer's
`replay.mjs` from the HACP checkout. All five pairs agreed and all
12 negative readbacks returned their expected diagnostics.

| Case | Refusal or control outcome | Durable claims | Durable starts |
| --- | --- | ---: | ---: |
| Exact approval | Fixed local observation completed | 1 | 1 |
| No artifact | Native claim verifier: `MISSING_AUTHORITY` | 0 | 0 |
| Intact, other successor | Exchange adapter: `SCOPE_CONFLICT` | 0 | 0 |
| Malformed bytes | Intake harness: `parse` | 0 | 0 |
| Schema-invalid value | Intake harness: `schema` | 0 | 0 |
| Digest mismatch | Intake harness: `digest` | 0 | 0 |

Counts came from separate read-only SQLite queries, not the wire assertion.
The unusable inputs stopped in the proof harness before native claim or
start calls. This verifies the bounded exchange, not a production entry
point for raw decision artifacts.

## WITS

WITS source `c9abd6c31b362eedf1548321aabec113de6f207d` with an isolated
test-only patch (SHA-256
`1ca34558d1fa253448f9b7d6d1d87f966ed572d13fa3dae6685c25dc4af5832a`).
The probe reused WITS schema and digest checks for intake. It reused the
same packet and invocation in each isolated PostgreSQL 18.3 fixture.

HACP independently reran the commands in WITS's `verifier-replay.json`
against the local pinned verifier, checking each input hash and CLI
exit and diagnostic. All five pairs passed, and all nine negative controls
were rejected as expected. The replay receipt SHA-256 is
`638f0a40beb989dfa32d7bc6168e76f90986e49b605cf92112512a9f10b75385`.

| Case | Accepted admissions | Recorded starts |
| --- | ---: | ---: |
| Exact approval (local candidate) | 1 | 1 |
| No artifact | 0 | 0 |
| Intact, other successor | 0 | 0 |
| Parse failure | 0 | 0 |
| Schema failure | 0 | 0 |
| Digest failure | 0 | 0 |

HACP cross-checked the independent before/after database-count exports
against the replay receipt. It did not rerun either producer's database
probe. WITS stopped unusable inputs in the test-only intake boundary;
no production byte-intake endpoint was exercised. There were no provider
calls, jobs, or outbox messages. Both lanes verified their own one-way
exports against HACP; neither result claims mutual consumption between
the native implementations or resolves the separate release gate.
