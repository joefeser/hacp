# Decision intake refusal candidate

[HACP #81](https://github.com/joefeser/hacp/issues/81) defines a separate
pre-start refusal for a decision artifact presented on an actual attempt
whose decision identity cannot be verified. Waiting, observed absence,
and an intact but insufficient decision keep their existing meanings.
The v0.3 and v0.4-candidate stop contracts and digests do not change.

Route by both schema version and record kind. This kind is
`hacp.v0_4_candidate.decision_intake_refusal` at `hacp-0.4-candidate`.
Legacy readers may not understand it. They must not reinterpret it as
an absent-basis stop or treat it as authority to continue.

The producer binds the refusal to the packet ID and digest and the
attempted invocation. Its observation carries two fields:

- `evidenceRef`: opaque, producer-issued reference to the intake observation.
  Do not derive this value from the artifact or embed artifact bytes,
  parser messages, identifiers extracted from the artifact, or secrets.
- `failureStage`: first failed gate, `parse` for decoding or parsing,
  `schema` for a parsed value that is not a valid supported decision,
  or `digest` for a schema-valid decision whose identity digest cannot
  be verified. A correctly formed and verified decision that lacks
  authority is still an intact decision, not an intake failure.

Do not emit a decision ID, decision digest, or payload. Seal the
record using SHA-256 over the UTF-8 RFC 8785 serialization of
`{domain, record}`, with domain
`io.hacp.decision-intake-refusal.v0.4-candidate` and the top-level
`digest` excluded from `record`.

Supply readback from the attempt/intake boundary independently of the
refusal assertion: `{packet, successorInvocationId, decisionReadback}`
where `packet` is the original packet and `decisionReadback` contains
`kind: "unusable"`, the same `evidenceRef` and the same `failureStage`.
An unavailable observation is not proof of absence. A known contradiction
does not validate. The verifier checks shape, bindings, and digests,
not readback authenticity or whether work actually started.
Read accepted admission and start counts from native state independently;
`successorWorkBegan: false` is an assertion, not proof of either count.

```sh
node --test scripts/validate-v04-decision-intake-refusal.test.mjs
node scripts/check-v04-decision-intake-refusal-exchange.mjs REFUSAL.json ATTEMPT-READBACK.json
```

Replay exits 0 for agreement, 1 for rejected evidence, and 2 for invalid
input files or usage. No raw input or parser error is printed by the CLI.
