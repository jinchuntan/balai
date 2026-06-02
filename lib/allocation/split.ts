/**
 * Fair cost allocation — deterministic, tested, no LLM.
 *
 * Splits a total cost across residents by share-unit percentage and flags
 * any resident whose share exceeds their monthly budget cap.
 *
 * gotong-royong: everyone pitches in proportionally.
 */

export interface ResidentInput {
  name: string;
  unitPct: number; // e.g. 25.0 for 25%
  cap: number; // monthly budget cap
}

export interface ResidentShare {
  name: string;
  unitPct: number;
  amount: number; // their share in currency, rounded to 2 decimals
  cap: number;
  exceedsCap: boolean;
}

export interface SplitResult {
  totalCost: number;
  shares: ResidentShare[];
  needsHumanApproval: boolean;
  flaggedResidents: string[];
}

/**
 * Round a number to 2 decimal places using "round half up" strategy.
 * JavaScript's Math.round does "round half to even" for .5 cases in some engines,
 * so we use an explicit implementation.
 */
function roundHalfUp(value: number): number {
  // Shift, round, shift back. Handle floating point with epsilon.
  return Math.round(value * 100 + Number.EPSILON) / 100;
}

/**
 * Split totalCost across residents by share-unit percentage.
 *
 * @param totalCost - The total cost to split (must be >= 0)
 * @param residents - List of residents with name, unitPct, and cap
 * @returns SplitResult with each resident's share and approval flags
 * @throws Error if totalCost < 0, percentages don't sum to 100, or residents is empty
 */
export function computeFairSplit(
  totalCost: number,
  residents: ResidentInput[]
): SplitResult {
  if (totalCost < 0) {
    throw new Error("totalCost must be non-negative");
  }

  if (residents.length === 0) {
    throw new Error("residents list must not be empty");
  }

  // Validate percentages sum to 100
  const pctSum = residents.reduce((sum, r) => sum + r.unitPct, 0);
  if (Math.abs(pctSum - 100) > 0.001) {
    throw new Error(`unitPct values must sum to 100, got ${pctSum}`);
  }

  const shares: ResidentShare[] = [];
  const flagged: string[] = [];

  for (const r of residents) {
    const amount = roundHalfUp((r.unitPct / 100) * totalCost);
    const exceedsCap = amount > r.cap;

    if (exceedsCap) {
      flagged.push(r.name);
    }

    shares.push({
      name: r.name,
      unitPct: r.unitPct,
      amount,
      cap: r.cap,
      exceedsCap,
    });
  }

  return {
    totalCost,
    shares,
    needsHumanApproval: flagged.length > 0,
    flaggedResidents: flagged,
  };
}
