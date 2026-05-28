"""Load scenario and agent configuration from YAML."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml


def load_scenario(path: str | Path | None = None) -> dict[str, Any]:
    """Load the scenario YAML file."""
    if path is None:
        path = Path(__file__).parent / "scenario.yaml"
    else:
        path = Path(path)
    with open(path) as f:
        return yaml.safe_load(f)


def load_prompt(template_name: str) -> str:
    """Load a system prompt template from the prompts directory."""
    prompt_dir = Path(__file__).parent.parent / "agents" / "prompts"
    path = prompt_dir / f"{template_name}.txt"
    return path.read_text(encoding="utf-8")


def format_resident_prompt(template: str, resident: dict, building_name: str) -> str:
    """Fill in a resident prompt template with specific data."""
    return template.format(
        name=resident["name"],
        building_name=building_name,
        unit_pct=resident["unit_pct"],
        monthly_cap=resident["monthly_cap"],
        preferences=resident["preferences"],
    )


def format_committee_prompt(template: str, scenario: dict) -> str:
    """Fill in the committee prompt template."""
    committee = scenario["committee"]
    rules = committee["spending_rules"]
    policies_text = "\n".join(f"  - {p}" for p in committee["policies"])
    return template.format(
        building_name=scenario["building"]["name"],
        emergency_threshold=rules["emergency_threshold"],
        quorum_pct=rules["quorum_pct"],
        preferred_criteria=rules["preferred_criteria"],
        policies=policies_text,
    )


def format_ops_prompt(template: str, scenario: dict) -> str:
    """Fill in the ops prompt template."""
    building = scenario["building"]
    lines = []
    for asset in building["assets"]:
        line = f"  - {asset['name']}: {asset['status']}, last serviced {asset['last_service']}"
        if "issue" in asset:
            line += f" — ISSUE: {asset['issue']}"
        lines.append(line)
    return template.format(
        building_name=building["name"],
        assets_summary="\n".join(lines),
    )


def format_contractor_prompt(template: str, contractor: dict, building_name: str) -> str:
    """Fill in a contractor prompt template."""
    q = contractor["quote"]
    return template.format(
        name=contractor["name"],
        building_name=building_name,
        price=q["price"],
        eta_days=q["eta_days"],
        scope=q["scope"],
        warranty_months=q["warranty_months"],
    )


def format_penghulu_prompt(template: str, building_name: str) -> str:
    """Fill in the Penghulu prompt template."""
    return template.format(building_name=building_name)
