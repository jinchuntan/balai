"""Tests for the fair cost allocation module."""

import pytest
from decimal import Decimal

from balai.allocation.split import compute_fair_split


RESIDENTS = [
    {"name": "Resident A", "unit_pct": Decimal("30"), "cap": Decimal("6000")},
    {"name": "Resident B", "unit_pct": Decimal("25"), "cap": Decimal("5000")},
    {"name": "Resident C", "unit_pct": Decimal("25"), "cap": Decimal("4000")},
    {"name": "Resident D", "unit_pct": Decimal("20"), "cap": Decimal("3000")},
]


def test_basic_split():
    result = compute_fair_split(Decimal("18000"), RESIDENTS)
    assert result.total_cost == Decimal("18000")
    assert len(result.shares) == 4

    # 30% of 18000 = 5400
    assert result.shares[0].amount == Decimal("5400.00")
    # 25% of 18000 = 4500
    assert result.shares[1].amount == Decimal("4500.00")
    assert result.shares[2].amount == Decimal("4500.00")
    # 20% of 18000 = 3600
    assert result.shares[3].amount == Decimal("3600.00")


def test_cap_flagging():
    """Residents whose share exceeds their cap should be flagged."""
    result = compute_fair_split(Decimal("18000"), RESIDENTS)

    # Resident C: 4500 > 4000 cap -> flagged
    assert result.shares[2].exceeds_cap is True
    # Resident D: 3600 > 3000 cap -> flagged
    assert result.shares[3].exceeds_cap is True

    # Resident A: 5400 < 6000 -> not flagged
    assert result.shares[0].exceeds_cap is False
    # Resident B: 4500 < 5000 -> not flagged
    assert result.shares[1].exceeds_cap is False

    assert result.needs_human_approval is True
    assert set(result.flagged_residents) == {"Resident C", "Resident D"}


def test_no_flags_when_within_cap():
    """No human approval needed when all shares are within cap."""
    generous = [
        {"name": "A", "unit_pct": Decimal("50"), "cap": Decimal("100000")},
        {"name": "B", "unit_pct": Decimal("50"), "cap": Decimal("100000")},
    ]
    result = compute_fair_split(Decimal("1000"), generous)
    assert result.needs_human_approval is False
    assert result.flagged_residents == []


def test_rounding():
    """Amounts should be rounded to 2 decimal places."""
    residents = [
        {"name": "A", "unit_pct": Decimal("33.33"), "cap": Decimal("100000")},
        {"name": "B", "unit_pct": Decimal("33.34"), "cap": Decimal("100000")},
        {"name": "C", "unit_pct": Decimal("33.33"), "cap": Decimal("100000")},
    ]
    result = compute_fair_split(Decimal("10000"), residents)
    for share in result.shares:
        # Check it has at most 2 decimal places
        assert share.amount == share.amount.quantize(Decimal("0.01"))


def test_zero_cost():
    result = compute_fair_split(Decimal("0"), RESIDENTS)
    for share in result.shares:
        assert share.amount == Decimal("0.00")
    assert result.needs_human_approval is False


def test_negative_cost_raises():
    with pytest.raises(ValueError, match="non-negative"):
        compute_fair_split(Decimal("-100"), RESIDENTS)


def test_pct_not_100_raises():
    bad = [
        {"name": "A", "unit_pct": Decimal("50"), "cap": Decimal("10000")},
        {"name": "B", "unit_pct": Decimal("40"), "cap": Decimal("10000")},
    ]
    with pytest.raises(ValueError, match="sum to 100"):
        compute_fair_split(Decimal("1000"), bad)


def test_empty_residents_raises():
    with pytest.raises(ValueError, match="not be empty"):
        compute_fair_split(Decimal("1000"), [])
