"""Emit a synthetic pre-start stop from independently supplied attempt facts."""

import hashlib
import json
import sys


def check_canonical_subset(value):
    if isinstance(value, dict):
        for key, item in value.items():
            check_canonical_subset(key)
            check_canonical_subset(item)
    elif isinstance(value, list):
        for item in value:
            check_canonical_subset(item)
    elif isinstance(value, str):
        if any(not 32 <= ord(char) <= 126 for char in value):
            raise ValueError("example supports printable ASCII only")
    elif not isinstance(value, bool):
        raise ValueError("value falls outside the example's canonical subset")


def canonical_bytes(value):
    # For objects, arrays, booleans and printable ASCII strings, these settings
    # produce RFC 8785 bytes.
    check_canonical_subset(value)
    return json.dumps(value, sort_keys=True, separators=(",", ":")).encode("ascii")


def emit_stop(attempt):
    packet = attempt["packet"]
    readback = attempt.get("decisionReadback")
    if not isinstance(readback, dict):
        raise ValueError("explicit decision observation required")
    if readback == {"kind": "absent"}:
        basis = {"kind": "absent"}
        reason = "MISSING_AUTHORITY"
    elif set(readback) == {"kind", "decision"} and readback["kind"] == "present":
        decision = readback["decision"]
        basis = {
            "kind": "present",
            "decision": {"id": decision["decisionId"], "digest": decision["digest"]},
        }
        # The synthetic scenario supplies the refusal reason.
        reason = attempt["stopReason"]
    else:
        raise ValueError("explicit decision observation required")

    stop = {
        "recordKind": "hacp.v0_4_candidate.stop_response",
        "schemaVersion": "hacp-0.4-candidate",
        "stopId": "synthetic-wire-stop",
        "packet": {"id": packet["packetId"], "digest": packet["digest"]},
        "decisionBasis": basis,
        "profileId": "hacp-accountable-continuation-v0.3-candidate",
        "successorInvocationId": attempt["successorInvocationId"],
        "stopReason": reason,
        "whatDoesNotLineUp": "The synthetic scenario records a pre-start refusal.",
        "evidenceRefs": ["synthetic-attempt-readback"],
        "minimalCorrection": "Obtain a current decision for this successor.",
        "successorWorkBegan": False,
        "boundaryStatement": "This record asserts refusal before start.",
    }
    domain = "io.hacp.stop-response.v0.4-candidate"
    digest = hashlib.sha256(canonical_bytes({"domain": domain, "record": stop})).hexdigest()
    stop["digest"] = {
        "algorithm": "sha256",
        "canonicalization": "json-rfc8785-jcs",
        "digestDomain": domain,
        "value": digest,
    }
    return stop


if __name__ == "__main__":
    try:
        stop = emit_stop(json.load(sys.stdin))
    except (ValueError, TypeError, KeyError) as exc:
        sys.exit(str(exc))
    print(json.dumps(stop))
