"""Fair cost allocation — deterministic, tested, no LLM.

Splits a total cost across residents by share-unit percentage and flags
any resident whose share exceeds their monthly budget cap.

gotong-royong: everyone pitches in proportionally.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP


@dataclass(frozen=True)
class ResidentShare:
    """One resident's computed share of a cost."""

    name: str
    unit_pct: Decimal  # e.g. Decimal("25.00") for 25%
    amount: Decimal  # their share in currency
    cap: Decimal  # monthly budget cap
    exceeds_cap: bool  # True if amount > cap


@dataclass(frozen=True)
class SplitResult:
    """Result of a fair cost split."""

    total_cost: Decimal
    shares: list[ResidentShare]
    needs_human_approval: bool  # True if any resident exceeds cap
    flagged_residents: list[str]  # names of residents who exceed cap


def compute_fair_split(
    total_cost: Decimal,
    residents: list[dict],  # [{"name": str, "unit_pct": Decimal, "cap": Decimal}, ...]
) -> SplitResult:
    """
    Split total_cost across residents by share-unit percentage.

    Args:
        total_cost: The total cost to split.
        residents: List of dicts with "name", "unit_pct" (Decimal, sums to 100),
                   and "cap" (Decimal, monthly budget cap).

    Returns:
        SplitResult with each resident's share and whether human approval is needed.

    Raises:
        ValueError: If unit_pct values don't sum to 100 or total_cost is negative.
    """
    if total_cost < 0:
        raise ValueError("total_cost must be non-negative")

    if not residents:
        raise ValueError("residents list must not be empty")

    # Validate percentages sum to 100
    pct_sum = sum(Decimal(str(r["unit_pct"])) for r in residents)
    if pct_sum != Decimal("100"):
        raise ValueError(f"unit_pct values must sum to 100, got {pct_sum}")

    shares: list[ResidentShare] = []
    flagged: list[str] = []

    for r in residents:
        name = r["name"]
        unit_pct = Decimal(str(r["unit_pct"]))
        cap = Decimal(str(r["cap"]))

        # Compute share: (pct / 100) * total, rounded to 2 decimal places
        amount = (unit_pct / Decimal("100") * total_cost).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

        exceeds = amount > cap
        if exceeds:
            flagged.append(name)

        shares.append(ResidentShare(
            name=name,
            unit_pct=unit_pct,
            amount=amount,
            cap=cap,
            exceeds_cap=exceeds,
        ))

    return SplitResult(
        total_cost=total_cost,
        shares=shares,
        needs_human_approval=len(flagged) > 0,
        flagged_residents=flagged,
    )
