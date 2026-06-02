import { describe, it, expect } from "vitest";
import {
  computeFairSplit,
  type ResidentInput,
} from "@/lib/allocation/split";

const baseResidents: ResidentInput[] = [
  { name: "Resident A", unitPct: 30.0, cap: 6000 },
  { name: "Resident B", unitPct: 25.0, cap: 5000 },
  { name: "Resident C", unitPct: 25.0, cap: 4000 },
  { name: "Resident D", unitPct: 20.0, cap: 3000 },
];

describe("computeFairSplit", () => {
  it("basic split — correct amounts by percentage", () => {
    const result = computeFairSplit(18000, baseResidents);

    expect(result.totalCost).toBe(18000);
    expect(result.shares).toHaveLength(4);
    expect(result.shares[0].amount).toBe(5400); // 30% of 18000
    expect(result.shares[1].amount).toBe(4500); // 25% of 18000
    expect(result.shares[2].amount).toBe(4500); // 25% of 18000
    expect(result.shares[3].amount).toBe(3600); // 20% of 18000
  });

  it("flags residents who exceed their cap", () => {
    const result = computeFairSplit(18000, baseResidents);

    // Resident C: 4500 > 4000 cap
    expect(result.shares[2].exceedsCap).toBe(true);
    // Resident D: 3600 > 3000 cap
    expect(result.shares[3].exceedsCap).toBe(true);

    expect(result.needsHumanApproval).toBe(true);
    expect(result.flaggedResidents).toEqual(["Resident C", "Resident D"]);
  });

  it("no flags when all within caps", () => {
    const result = computeFairSplit(10000, baseResidents);

    // 3000, 2500, 2500, 2000 — all within caps
    for (const share of result.shares) {
      expect(share.exceedsCap).toBe(false);
    }
    expect(result.needsHumanApproval).toBe(false);
    expect(result.flaggedResidents).toEqual([]);
  });

  it("rounds to 2 decimal places", () => {
    const residents: ResidentInput[] = [
      { name: "A", unitPct: 33.33, cap: 10000 },
      { name: "B", unitPct: 33.33, cap: 10000 },
      { name: "C", unitPct: 33.34, cap: 10000 },
    ];
    const result = computeFairSplit(10000, residents);

    // 33.33% of 10000 = 3333.00
    expect(result.shares[0].amount).toBe(3333.0);
    expect(result.shares[1].amount).toBe(3333.0);
    // 33.34% of 10000 = 3334.00
    expect(result.shares[2].amount).toBe(3334.0);
  });

  it("handles zero cost", () => {
    const result = computeFairSplit(0, baseResidents);

    expect(result.totalCost).toBe(0);
    for (const share of result.shares) {
      expect(share.amount).toBe(0);
      expect(share.exceedsCap).toBe(false);
    }
    expect(result.needsHumanApproval).toBe(false);
  });

  it("throws on negative cost", () => {
    expect(() => computeFairSplit(-1, baseResidents)).toThrow(
      "totalCost must be non-negative"
    );
  });

  it("throws when percentages don't sum to 100", () => {
    const bad: ResidentInput[] = [
      { name: "A", unitPct: 50, cap: 5000 },
      { name: "B", unitPct: 40, cap: 5000 },
    ];
    expect(() => computeFairSplit(10000, bad)).toThrow(
      "unitPct values must sum to 100"
    );
  });

  it("throws on empty residents", () => {
    expect(() => computeFairSplit(10000, [])).toThrow(
      "residents list must not be empty"
    );
  });
});
