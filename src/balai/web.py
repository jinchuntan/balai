"""FastAPI web UI — live Balai room with SSE, cost-split table, approval gate."""

from __future__ import annotations

import asyncio
import json
import logging
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sse_starlette.sse import EventSourceResponse

from balai.transports.local import LocalTransport
from balai.audit.log import AuditLog
from balai.orchestrator.penghulu import PenghuluOrchestrator
from balai.transports.base import Message

load_dotenv()

logger = logging.getLogger("balai.web")
logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Balai — Agentic Meeting Hall")

# Global state for the current session
_state: dict[str, Any] = {
    "transport": None,
    "audit": None,
    "orchestrator": None,
    "messages": [],
    "sse_queues": [],  # list of asyncio.Queue for SSE clients
    "approval_pending": None,  # {"resident", "amount", "description", "future"}
    "running": False,
    "split_result": None,
}


def _push_event(event_type: str, data: dict):
    """Push an SSE event to all connected clients."""
    payload = json.dumps({"type": event_type, **data}, default=str)
    for q in _state["sse_queues"]:
        q.put_nowait(payload)


async def _on_message(msg: Message):
    """Callback for room messages — forward to SSE clients."""
    entry = {
        "sender": msg.sender,
        "content": msg.content,
        "role": msg.metadata.get("role", ""),
        "timestamp": msg.timestamp,
    }
    _state["messages"].append(entry)
    _push_event("message", entry)


async def _human_approval(resident_name: str, amount: str, description: str) -> bool:
    """Web-based human approval gate — pauses until the UI responds."""
    future: asyncio.Future[bool] = asyncio.get_event_loop().create_future()
    _state["approval_pending"] = {
        "resident": resident_name,
        "amount": amount,
        "description": description,
        "future": future,
    }
    _push_event("approval_request", {
        "resident": resident_name,
        "amount": amount,
        "description": description,
    })
    # Block until the UI sends a response
    approved = await future
    _state["approval_pending"] = None
    return approved


@app.get("/", response_class=HTMLResponse)
async def index():
    """Serve the single-page UI."""
    html_path = Path(__file__).parent.parent.parent / "static" / "index.html"
    return HTMLResponse(html_path.read_text(encoding="utf-8"))


@app.get("/api/events")
async def sse_events(request: Request):
    """SSE endpoint for live room updates."""
    queue: asyncio.Queue = asyncio.Queue()
    _state["sse_queues"].append(queue)

    async def event_generator():
        try:
            # Send existing messages as initial state
            for msg in _state["messages"]:
                yield {"data": json.dumps({"type": "message", **msg}, default=str)}

            # Send current split result if available
            if _state["split_result"]:
                yield {"data": json.dumps({"type": "split", **_state["split_result"]}, default=str)}

            # Send pending approval if any
            if _state["approval_pending"]:
                p = _state["approval_pending"]
                yield {"data": json.dumps({
                    "type": "approval_request",
                    "resident": p["resident"],
                    "amount": p["amount"],
                    "description": p["description"],
                }, default=str)}

            while True:
                if await request.is_disconnected():
                    break
                try:
                    data = await asyncio.wait_for(queue.get(), timeout=30)
                    yield {"data": data}
                except asyncio.TimeoutError:
                    yield {"data": json.dumps({"type": "heartbeat"})}
        finally:
            _state["sse_queues"].remove(queue)

    return EventSourceResponse(event_generator())


@app.post("/api/start")
async def start_scenario():
    """Start the Balai scenario."""
    if _state["running"]:
        return JSONResponse({"error": "Scenario already running"}, status_code=409)

    _state["messages"] = []
    _state["running"] = True

    transport = LocalTransport()
    audit = AuditLog("audit.jsonl")

    _state["transport"] = transport
    _state["audit"] = audit

    orchestrator = PenghuluOrchestrator(
        transport=transport,
        audit_log=audit,
        on_message=_on_message,
    )
    _state["orchestrator"] = orchestrator

    async def run_and_finish():
        try:
            result = await orchestrator.run_scenario(
                human_approval_fn=_human_approval,
            )
            _state["split_result"] = {
                "shares": [
                    {"name": s.name, "unit_pct": str(s.unit_pct),
                     "amount": str(s.amount), "cap": str(s.cap),
                     "exceeds_cap": s.exceeds_cap}
                    for s in orchestrator._split_result.shares
                ] if orchestrator._split_result else [],
                "total_cost": str(orchestrator._split_result.total_cost) if orchestrator._split_result else "0",
            }
            _push_event("split", _state["split_result"])
            _push_event("scenario_complete", {"result": result})
        except Exception as e:
            logger.exception("Scenario failed")
            _push_event("error", {"message": str(e)})
        finally:
            _state["running"] = False

    asyncio.create_task(run_and_finish())
    return JSONResponse({"status": "started"})


@app.post("/api/approve")
async def approve(request: Request):
    """Handle human approval response from the UI."""
    if not _state["approval_pending"]:
        return JSONResponse({"error": "No approval pending"}, status_code=400)

    body = await request.json()
    approved = body.get("approved", False)

    _state["approval_pending"]["future"].set_result(approved)
    return JSONResponse({"status": "ok", "approved": approved})


@app.get("/api/audit")
async def get_audit():
    """Return the audit log entries."""
    audit: AuditLog | None = _state["audit"]
    if not audit:
        return JSONResponse({"entries": []})

    from dataclasses import asdict
    entries = [asdict(e) for e in audit.entries]
    return JSONResponse({"entries": entries})


@app.get("/api/status")
async def status():
    """Return the current session status."""
    return JSONResponse({
        "running": _state["running"],
        "message_count": len(_state["messages"]),
        "approval_pending": _state["approval_pending"] is not None,
        "audit_count": len(_state["audit"]) if _state["audit"] else 0,
    })
