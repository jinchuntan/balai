"""CLI runner for the Balai scenario."""

from __future__ import annotations

import argparse
import asyncio
import logging
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

from balai.transports.local import LocalTransport
from balai.audit.log import AuditLog
from balai.orchestrator.penghulu import PenghuluOrchestrator

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("balai")


def get_transport(transport_type: str):
    """Create the appropriate transport."""
    if transport_type == "local":
        return LocalTransport()
    elif transport_type == "band":
        try:
            from balai.transports.band import BandTransport
            return BandTransport()
        except ImportError:
            logger.error(
                "BandTransport requires band-sdk. "
                "Install with: pip install balai[band]"
            )
            sys.exit(1)
    else:
        logger.error(f"Unknown transport: {transport_type}")
        sys.exit(1)


async def run():
    """Run the full Balai scenario from the CLI."""
    parser = argparse.ArgumentParser(
        description="Balai — agentic meeting hall for communal-property decisions"
    )
    parser.add_argument(
        "--transport", "-t",
        default=os.getenv("TRANSPORT", "local"),
        choices=["local", "band"],
        help="Transport type (default: local)",
    )
    parser.add_argument(
        "--scenario", "-s",
        default=None,
        help="Path to scenario YAML file (default: built-in lift repair)",
    )
    parser.add_argument(
        "--audit-log", "-a",
        default="audit.jsonl",
        help="Path to audit log file (default: audit.jsonl)",
    )
    args = parser.parse_args()

    # Check for API key
    if not os.getenv("ANTHROPIC_API_KEY"):
        logger.error("ANTHROPIC_API_KEY not set. Please set it in .env or environment.")
        sys.exit(1)

    transport = get_transport(args.transport)
    audit = AuditLog(args.audit_log)

    async def on_message(msg):
        """Print messages to CLI."""
        role_colors = {
            "penghulu": "\033[1;35m",   # bold magenta
            "ops": "\033[1;33m",        # bold yellow
            "committee": "\033[1;36m",  # bold cyan
            "resident": "\033[1;32m",   # bold green
            "contractor": "\033[1;34m", # bold blue
        }
        role = msg.metadata.get("role", "")
        color = role_colors.get(role, "\033[0m")
        reset = "\033[0m"
        print(f"\n{color}[{msg.sender}]{reset}")
        print(msg.content)
        print()

    orchestrator = PenghuluOrchestrator(
        transport=transport,
        audit_log=audit,
        scenario_path=args.scenario,
        on_message=on_message,
    )

    print("\n" + "=" * 60)
    print("  🏛️  BALAI — Agentic Meeting Hall")
    print("  gotong-royong • penghulu • transparent governance")
    print("=" * 60 + "\n")

    result = orchestrator.run_scenario()
    summary = await result

    print("\n" + "=" * 60)
    print(f"  Session result: {summary['status'].upper()}")
    if summary["status"] == "finalized":
        print(f"  Vendor: {summary['vendor']}")
        print(f"  Total:  RM {summary['total_cost']}")
    print(f"  Audit entries: {len(audit)}")
    valid, msg = audit.verify_chain()
    print(f"  Chain integrity: {'✅ OK' if valid else f'❌ {msg}'}")
    print("=" * 60 + "\n")
