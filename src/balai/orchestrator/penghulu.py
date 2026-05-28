"""Penghulu orchestrator — drives the Balai meeting flow.

The Penghulu is the neutral arbiter. It:
  1. Opens the room and sets the agenda
  2. Invites all agents and drives the conversation step by step
  3. Uses deterministic allocation (not LLM) for cost splits
  4. Raises human-approval gates for flagged residents
  5. Finalizes and seals the decision in the audit log
"""

from __future__ import annotations

import asyncio
import logging
import os
from decimal import Decimal
from typing import Any, Callable, Awaitable

import anthropic

from balai.transports.base import RoomTransport, Message
from balai.allocation.split import compute_fair_split, SplitResult
from balai.audit.log import AuditLog
from balai.config.loader import (
    load_scenario,
    load_prompt,
    format_resident_prompt,
    format_committee_prompt,
    format_ops_prompt,
    format_contractor_prompt,
    format_penghulu_prompt,
)
from balai.agents.base import BalaiAgent

logger = logging.getLogger(__name__)

# Type for the human-approval callback
HumanApprovalFn = Callable[[str, str, str], Awaitable[bool]]
# Signature: (resident_name, amount_str, description) -> approved (True/False)

# Type for message broadcast callback (for UI)
MessageCallback = Callable[[Message], Awaitable[None]]


class PenghuluOrchestrator:
    """
    Drives the Balai meeting for a given scenario.

    Usage:
        orchestrator = PenghuluOrchestrator(transport, audit_log)
        await orchestrator.run_scenario(human_approval_fn=my_approval_fn)
    """

    def __init__(
        self,
        transport: RoomTransport,
        audit_log: AuditLog,
        scenario_path: str | None = None,
        on_message: MessageCallback | None = None,
    ) -> None:
        self.transport = transport
        self.audit = audit_log
        self.scenario = load_scenario(scenario_path)
        self._on_message = on_message
        self._agents: dict[str, BalaiAgent] = {}
        self._client = anthropic.Anthropic()
        self._penghulu_model = os.getenv("BALAI_ORCHESTRATOR_MODEL", "claude-sonnet-4-5-20250514")
        self._worker_model = os.getenv("BALAI_WORKER_MODEL", "claude-haiku-4-5-20251001")
        self._penghulu_conversation: list[dict[str, str]] = []
        self._split_result: SplitResult | None = None

    async def _broadcast(self, sender: str, content: str, role: str = "", mentions: list[str] | None = None) -> None:
        """Send a message to the room and notify the UI callback."""
        msg = Message(
            sender=sender,
            content=content,
            mentions=mentions or [],
            metadata={"role": role},
        )
        await self.transport.send(msg)
        if self._on_message:
            await self._on_message(msg)

    async def _penghulu_say(self, content: str, mentions: list[str] | None = None) -> None:
        """Penghulu speaks to the room."""
        self._penghulu_conversation.append({"role": "assistant", "content": content})
        await self._broadcast("Penghulu", content, role="penghulu", mentions=mentions)

    async def _agent_respond(self, agent_name: str, prompt: str) -> str:
        """Ask a specific agent to respond to a prompt. Returns the response."""
        agent = self._agents[agent_name]
        agent.inject_context(prompt)
        response = await agent._think()
        agent._conversation.append({"role": "assistant", "content": response})
        await self._broadcast(agent_name, response, role=agent.role)
        return response

    async def _setup_agents(self) -> None:
        """Create and connect all agents from scenario config."""
        scenario = self.scenario
        building_name = scenario["building"]["name"]

        # Load prompt templates
        resident_tpl = load_prompt("resident")
        committee_tpl = load_prompt("committee")
        ops_tpl = load_prompt("ops")
        contractor_tpl = load_prompt("contractor")

        # OpsAgent
        ops_prompt = format_ops_prompt(ops_tpl, scenario)
        self._agents["OpsAgent"] = BalaiAgent(
            name="OpsAgent", role="ops", system_prompt=ops_prompt,
            transport=self.transport, model=self._worker_model,
        )

        # CommitteeAgent
        committee_prompt = format_committee_prompt(committee_tpl, scenario)
        self._agents["CommitteeAgent"] = BalaiAgent(
            name="CommitteeAgent", role="committee", system_prompt=committee_prompt,
            transport=self.transport, model=self._worker_model,
        )

        # Residents
        for r in scenario["residents"]:
            prompt = format_resident_prompt(resident_tpl, r, building_name)
            self._agents[r["name"]] = BalaiAgent(
                name=r["name"], role="resident", system_prompt=prompt,
                transport=self.transport, model=self._worker_model,
            )

        # Contractors
        for c in scenario["contractors"]:
            prompt = format_contractor_prompt(contractor_tpl, c, building_name)
            self._agents[c["name"]] = BalaiAgent(
                name=c["name"], role="contractor", system_prompt=prompt,
                transport=self.transport, model=self._worker_model,
            )

        # Connect all agents
        await self.transport.connect("Penghulu")
        for agent in self._agents.values():
            await agent.join()

    async def run_scenario(
        self,
        human_approval_fn: HumanApprovalFn | None = None,
    ) -> dict[str, Any]:
        """
        Run the canonical Balai scenario end-to-end.

        Args:
            human_approval_fn: Async callback for human approval gates.
                If None, uses CLI input.

        Returns:
            Summary dict with decision details.
        """
        if human_approval_fn is None:
            human_approval_fn = _cli_approval

        await self._setup_agents()
        scenario = self.scenario
        building_name = scenario["building"]["name"]
        issue = scenario["scenario"]["issue"]

        self.audit.append("Penghulu", "room_opened", {
            "scenario": scenario["scenario"]["name"],
            "building": building_name,
        })

        # ── STEP 1: OpsAgent reports the issue ──
        await self._penghulu_say(
            f"🏛️ **Balai Session Opened** — {scenario['scenario']['name']}\n\n"
            f"Welcome to the Balai of {building_name}. I am the Penghulu, your neutral arbiter.\n\n"
            f"@OpsAgent, please report the current issue."
        )

        ops_report = await self._agent_respond(
            "OpsAgent",
            f"Please report the issue with {issue['asset']}. "
            f"Include severity, safety risk status, and maintenance history."
        )

        self.audit.append("OpsAgent", "issue_reported", {
            "asset": issue["asset"],
            "severity": issue["severity"],
            "safety_risk": issue["safety_risk"],
            "report": ops_report[:500],
        })

        # ── STEP 2: Contractors present quotes ──
        await self._penghulu_say(
            "Thank you, OpsAgent. The issue is clear — this is a safety-critical emergency.\n\n"
            "I now invite our contractors to present their quotes.\n"
        )

        quotes_summary = []
        for contractor in scenario["contractors"]:
            cname = contractor["name"]
            q = contractor["quote"]

            response = await self._agent_respond(
                cname,
                f"Please present your quote for the emergency repair of {issue['asset']}."
            )

            quotes_summary.append({
                "contractor": cname,
                "price": q["price"],
                "eta_days": q["eta_days"],
                "scope": q["scope"],
                "warranty_months": q["warranty_months"],
            })

            self.audit.append(cname, "quote_submitted", {
                "price": q["price"],
                "eta_days": q["eta_days"],
                "warranty_months": q["warranty_months"],
            })

        # ── STEP 3: Committee evaluates ──
        quotes_text = "\n".join(
            f"- {q['contractor']}: RM {q['price']:,.2f}, {q['eta_days']}-day ETA, "
            f"{q['warranty_months']}-month warranty"
            for q in quotes_summary
        )
        await self._penghulu_say(
            f"Both quotes are now on the table:\n{quotes_text}\n\n"
            f"@CommitteeAgent, please evaluate these quotes against committee policy "
            f"and make your recommendation."
        )

        committee_response = await self._agent_respond(
            "CommitteeAgent",
            f"Two quotes have been submitted for the emergency repair of {issue['asset']}:\n"
            f"{quotes_text}\n\n"
            f"Please evaluate against committee policy and recommend one."
        )

        self.audit.append("CommitteeAgent", "recommendation_given", {
            "response": committee_response[:500],
        })

        # ── STEP 4: Penghulu picks option & computes fair split ──
        # Per committee policy: lowest cost meeting safety requirements
        # Select cheapest quote (deterministic — not LLM)
        chosen = min(quotes_summary, key=lambda q: q["price"])
        total_cost = Decimal(str(chosen["price"]))

        residents_data = [
            {
                "name": r["name"],
                "unit_pct": Decimal(str(r["unit_pct"])),
                "cap": Decimal(str(r["monthly_cap"])),
            }
            for r in scenario["residents"]
        ]

        self._split_result = compute_fair_split(total_cost, residents_data)
        split = self._split_result

        # Format the cost-split table
        table_lines = ["| Resident | Share % | Amount (RM) | Cap (RM) | Status |",
                       "|----------|---------|-------------|----------|--------|"]
        for s in split.shares:
            status = "⚠️ EXCEEDS CAP" if s.exceeds_cap else "✅ Within cap"
            table_lines.append(
                f"| {s.name} | {s.unit_pct}% | {s.amount:,.2f} | {s.cap:,.2f} | {status} |"
            )

        table_text = "\n".join(table_lines)

        await self._penghulu_say(
            f"Based on committee recommendation and policy (lowest cost meeting safety requirements), "
            f"I am proceeding with **{chosen['contractor']}** at **RM {total_cost:,.2f}**.\n\n"
            f"**Fair Cost Split** (by share-unit %):\n\n{table_text}\n\n"
            + (f"⚠️ **Human approval required** for: {', '.join(split.flagged_residents)}\n"
               if split.needs_human_approval else "All shares are within budget caps.\n")
            + "\nResidents, please confirm your consent."
        )

        self.audit.append("Penghulu", "cost_split_presented", {
            "vendor": chosen["contractor"],
            "total_cost": str(total_cost),
            "shares": [
                {"name": s.name, "amount": str(s.amount), "exceeds_cap": s.exceeds_cap}
                for s in split.shares
            ],
            "flagged": split.flagged_residents,
        })

        # ── STEP 5: Residents respond ──
        consents: dict[str, bool] = {}

        for s in split.shares:
            response = await self._agent_respond(
                s.name,
                f"The Penghulu has presented the cost split. Your share is RM {s.amount:,.2f}. "
                f"Your monthly cap is RM {s.cap:,.2f}. "
                + ("This EXCEEDS your cap. You must request human approval."
                   if s.exceeds_cap
                   else "This is within your cap. Please confirm your consent.")
            )

            if s.exceeds_cap:
                # HUMAN-IN-THE-LOOP GATE
                self.audit.append(s.name, "human_approval_requested", {
                    "amount": str(s.amount),
                    "cap": str(s.cap),
                })

                await self._penghulu_say(
                    f"⏸️ **HUMAN APPROVAL GATE** — {s.name}'s share of RM {s.amount:,.2f} "
                    f"exceeds their cap of RM {s.cap:,.2f}. Waiting for human decision..."
                )

                approved = await human_approval_fn(
                    s.name,
                    f"RM {s.amount:,.2f}",
                    f"Emergency repair of {issue['asset']} by {chosen['contractor']}. "
                    f"Your share-unit is {s.unit_pct}%. Monthly cap is RM {s.cap:,.2f}.",
                )

                consents[s.name] = approved
                self.audit.append(s.name, "human_approval_response", {
                    "approved": approved,
                    "amount": str(s.amount),
                })

                if approved:
                    await self._penghulu_say(
                        f"✅ **Human approval received** for {s.name}. Consent granted."
                    )
                else:
                    await self._penghulu_say(
                        f"❌ **Human approval DENIED** for {s.name}. "
                        f"The decision cannot be finalized without full consent."
                    )
            else:
                consents[s.name] = True
                self.audit.append(s.name, "consent_given", {
                    "amount": str(s.amount),
                    "auto": True,
                })

        # ── STEP 6: Finalize ──
        all_approved = all(consents.values())

        if all_approved:
            summary = {
                "status": "finalized",
                "vendor": chosen["contractor"],
                "total_cost": str(total_cost),
                "scope": chosen["scope"],
                "eta_days": chosen["eta_days"],
                "warranty_months": chosen["warranty_months"],
                "consents": consents,
                "shares": {s.name: str(s.amount) for s in split.shares},
            }

            await self._penghulu_say(
                f"🎉 **Decision Finalized**\n\n"
                f"**Vendor:** {chosen['contractor']}\n"
                f"**Total Cost:** RM {total_cost:,.2f}\n"
                f"**Scope:** {chosen['scope']}\n"
                f"**ETA:** {chosen['eta_days']} days\n"
                f"**Warranty:** {chosen['warranty_months']} months\n\n"
                f"All residents have consented. The vendor is booked. "
                f"This decision is now sealed in the audit record.\n\n"
                f"Terima kasih — gotong-royong at its finest. 🏛️"
            )

            self.audit.append("Penghulu", "decision_finalized", summary)
        else:
            denied = [name for name, ok in consents.items() if not ok]
            summary = {
                "status": "blocked",
                "reason": f"Consent denied by: {', '.join(denied)}",
                "vendor": chosen["contractor"],
                "total_cost": str(total_cost),
                "consents": consents,
            }

            await self._penghulu_say(
                f"⛔ **Decision Blocked**\n\n"
                f"Consent was denied by: {', '.join(denied)}.\n"
                f"The Balai session is suspended. A new session will be needed "
                f"to revisit this decision.\n"
            )

            self.audit.append("Penghulu", "decision_blocked", summary)

        # Verify audit chain integrity
        valid, msg = self.audit.verify_chain()
        self.audit.append("Penghulu", "audit_verified", {"valid": valid, "message": msg})

        await self._penghulu_say(
            f"📋 **Audit trail sealed** — {len(self.audit)} entries, "
            f"chain integrity: {'✅ verified' if valid else '❌ BROKEN'}."
        )

        return summary


async def _cli_approval(resident_name: str, amount: str, description: str) -> bool:
    """Default CLI-based human approval gate."""
    print("\n" + "=" * 60)
    print(f"🔔 HUMAN APPROVAL REQUIRED")
    print(f"   Resident: {resident_name}")
    print(f"   Amount:   {amount}")
    print(f"   For:      {description}")
    print("=" * 60)

    loop = asyncio.get_event_loop()
    response = await loop.run_in_executor(None, lambda: input("Approve? (y/n): ").strip().lower())
    return response in ("y", "yes")
