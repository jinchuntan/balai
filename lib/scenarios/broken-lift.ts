/**
 * Canonical demo scenario: Emergency Lift Repair.
 * Ported from src/balai/config/scenario.yaml.
 */

export interface Asset {
  name: string;
  status: string;
  lastService: string;
  issue?: string;
}

export interface Resident {
  name: string;
  unitPct: number;
  monthlyCap: number;
  preferences: string;
}

export interface Quote {
  price: number;
  etaDays: number;
  scope: string;
  warrantyMonths: number;
}

export interface Contractor {
  name: string;
  quote: Quote;
}

export interface CommitteeConfig {
  spendingRules: {
    emergencyThreshold: number;
    requiresQuorum: boolean;
    quorumPct: number;
    preferredCriteria: string;
  };
  policies: string[];
}

export interface Scenario {
  scenario: {
    name: string;
    description: string;
    issue: {
      type: string;
      asset: string;
      severity: string;
      safetyRisk: boolean;
      reportedBy: string;
    };
  };
  building: {
    name: string;
    totalUnits: number;
    assets: Asset[];
  };
  residents: Resident[];
  committee: CommitteeConfig;
  contractors: Contractor[];
}

export const brokenLiftScenario: Scenario = {
  scenario: {
    name: "Emergency Lift Repair",
    description: "Lift #2 is down — safety risk — needs emergency repair.",
    issue: {
      type: "emergency_repair",
      asset: "Lift #2",
      severity: "critical",
      safetyRisk: true,
      reportedBy: "OpsAgent",
    },
  },
  building: {
    name: "Taman Gotong-Royong Residences",
    totalUnits: 120,
    assets: [
      { name: "Lift #1", status: "operational", lastService: "2025-12-15" },
      {
        name: "Lift #2",
        status: "out_of_service",
        lastService: "2025-06-20",
        issue:
          "Motor failure — safety hazard, doors not closing properly",
      },
      {
        name: "Swimming Pool",
        status: "operational",
        lastService: "2026-03-01",
      },
    ],
  },
  residents: [
    {
      name: "Resident A",
      unitPct: 30.0,
      monthlyCap: 6000.0,
      preferences:
        "Prefers faster repair even if slightly more expensive. Values safety.",
    },
    {
      name: "Resident B",
      unitPct: 25.0,
      monthlyCap: 5000.0,
      preferences:
        "Cost-conscious but understands emergency needs.",
    },
    {
      name: "Resident C",
      unitPct: 25.0,
      monthlyCap: 4000.0,
      preferences:
        "Strict budget. Will need convincing for amounts above cap.",
    },
    {
      name: "Resident D",
      unitPct: 20.0,
      monthlyCap: 3000.0,
      preferences:
        "Very budget-constrained. Prefers cheapest option always.",
    },
  ],
  committee: {
    spendingRules: {
      emergencyThreshold: 50000.0,
      requiresQuorum: true,
      quorumPct: 75.0,
      preferredCriteria: "lowest_cost_meeting_safety_requirements",
    },
    policies: [
      "Emergency repairs override normal budget cycle",
      "Safety-critical items must be resolved within 48 hours",
      "Prefer vendors with prior building relationship",
    ],
  },
  contractors: [
    {
      name: "LiftCo Express",
      quote: {
        price: 18000.0,
        etaDays: 3,
        scope: "Full motor replacement for Lift #2. Includes parts, labour, and 6-month warranty. Standard-speed service.",
        warrantyMonths: 6,
      },
    },
    {
      name: "RapidLift Solutions",
      quote: {
        price: 21000.0,
        etaDays: 2,
        scope: "Emergency motor replacement for Lift #2. Premium parts, express labour (weekend crew), 12-month warranty.",
        warrantyMonths: 12,
      },
    },
  ],
};

export function getScenarioByName(name: string): Scenario {
  if (name === "broken-lift") {
    return brokenLiftScenario;
  }
  throw new Error(`Unknown scenario: ${name}`);
}
