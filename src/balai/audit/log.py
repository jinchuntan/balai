"""Append-only, hash-chained JSONL audit log.

Each entry contains:
  - A SHA-256 hash of (prev_hash + content) for tamper detection
  - Timestamp, actor, action type, and arbitrary payload

The chain can be verified with verify_chain().
"""

from __future__ import annotations

import hashlib
import json
import time
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Any


GENESIS_HASH = "0" * 64  # hash of the genesis block


@dataclass
class AuditEntry:
    """A single entry in the audit log."""

    timestamp: float
    actor: str  # who performed the action
    action: str  # e.g. "quote_submitted", "consent_given", "decision_finalized"
    payload: dict[str, Any] = field(default_factory=dict)
    prev_hash: str = ""
    entry_hash: str = ""

    def compute_hash(self) -> str:
        """Compute SHA-256 hash of prev_hash + canonical content."""
        content = json.dumps({
            "timestamp": self.timestamp,
            "actor": self.actor,
            "action": self.action,
            "payload": self.payload,
            "prev_hash": self.prev_hash,
        }, sort_keys=True, default=str)
        return hashlib.sha256(content.encode()).hexdigest()


class AuditLog:
    """Append-only, hash-chained audit log stored as JSONL."""

    def __init__(self, path: str | Path | None = None) -> None:
        self._entries: list[AuditEntry] = []
        self._path = Path(path) if path else None
        if self._path and self._path.exists():
            self._load()

    def _load(self) -> None:
        """Load existing entries from JSONL file."""
        assert self._path is not None
        with open(self._path, "r") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                data = json.loads(line)
                entry = AuditEntry(**data)
                self._entries.append(entry)

    def append(self, actor: str, action: str, payload: dict[str, Any] | None = None) -> AuditEntry:
        """Append a new entry to the log, chained to the previous."""
        prev_hash = self._entries[-1].entry_hash if self._entries else GENESIS_HASH

        entry = AuditEntry(
            timestamp=time.time(),
            actor=actor,
            action=action,
            payload=payload or {},
            prev_hash=prev_hash,
        )
        entry.entry_hash = entry.compute_hash()
        self._entries.append(entry)

        # Persist to JSONL
        if self._path:
            with open(self._path, "a") as f:
                f.write(json.dumps(asdict(entry), default=str) + "\n")

        return entry

    def verify_chain(self) -> tuple[bool, str]:
        """
        Verify the integrity of the entire chain.

        Returns:
            (True, "ok") if valid, (False, "reason") if tampered.
        """
        if not self._entries:
            return True, "ok"

        # Check genesis
        if self._entries[0].prev_hash != GENESIS_HASH:
            return False, "first entry prev_hash is not genesis"

        for i, entry in enumerate(self._entries):
            # Recompute hash
            expected = entry.compute_hash()
            if entry.entry_hash != expected:
                return False, f"entry {i}: hash mismatch (expected {expected[:12]}..., got {entry.entry_hash[:12]}...)"

            # Check chain linkage
            if i > 0 and entry.prev_hash != self._entries[i - 1].entry_hash:
                return False, f"entry {i}: prev_hash doesn't match entry {i-1}"

        return True, "ok"

    @property
    def entries(self) -> list[AuditEntry]:
        return list(self._entries)

    def __len__(self) -> int:
        return len(self._entries)
