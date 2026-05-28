"""Tests for the hash-chained audit log."""

import json
import tempfile
from pathlib import Path

from balai.audit.log import AuditLog, AuditEntry, GENESIS_HASH


def test_empty_log_verifies():
    log = AuditLog()
    valid, msg = log.verify_chain()
    assert valid is True
    assert msg == "ok"


def test_append_and_chain():
    log = AuditLog()
    e1 = log.append("Penghulu", "room_opened", {"scenario": "lift_repair"})
    e2 = log.append("OpsAgent", "issue_reported", {"issue": "Lift #2 down"})

    assert e1.prev_hash == GENESIS_HASH
    assert e2.prev_hash == e1.entry_hash
    assert len(log) == 2


def test_verify_chain_ok():
    log = AuditLog()
    log.append("A", "action1")
    log.append("B", "action2")
    log.append("C", "action3")

    valid, msg = log.verify_chain()
    assert valid is True


def test_tamper_detection_hash():
    """Modifying an entry's payload should break verification."""
    log = AuditLog()
    log.append("A", "action1", {"value": 100})
    log.append("B", "action2", {"value": 200})

    # Tamper with the first entry's payload
    log._entries[0].payload["value"] = 999

    valid, msg = log.verify_chain()
    assert valid is False
    assert "hash mismatch" in msg


def test_tamper_detection_chain():
    """Breaking the chain linkage should be detected."""
    log = AuditLog()
    log.append("A", "action1")
    log.append("B", "action2")
    log.append("C", "action3")

    # Break the chain by modifying prev_hash of entry 2
    log._entries[2].prev_hash = "0" * 64

    valid, msg = log.verify_chain()
    assert valid is False


def test_persistence_jsonl():
    """Log should persist to and reload from a JSONL file."""
    with tempfile.NamedTemporaryFile(suffix=".jsonl", delete=False, mode="w") as f:
        path = Path(f.name)

    try:
        # Write
        log1 = AuditLog(path)
        log1.append("Penghulu", "decision_finalized", {"vendor": "LiftCo"})
        log1.append("Resident A", "consent_given", {"amount": "5400.00"})

        # Reload
        log2 = AuditLog(path)
        assert len(log2) == 2
        assert log2.entries[0].actor == "Penghulu"
        assert log2.entries[1].actor == "Resident A"

        # Verify reloaded chain
        valid, msg = log2.verify_chain()
        assert valid is True
    finally:
        path.unlink(missing_ok=True)


def test_genesis_hash_is_correct():
    """First entry should always reference the genesis hash."""
    log = AuditLog()
    e = log.append("X", "first")
    assert e.prev_hash == GENESIS_HASH
