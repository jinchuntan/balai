"""BandTransport — wraps the real Band (Thenvoi) SDK.

This is a stub implementation with clear TODOs for wiring up the real SDK.
See NOTES.md for details on the actual Band SDK API surface.

The real Band SDK uses:
  - thenvoi.Agent.create(adapter, agent_id, api_key) for agent creation
  - thenvoi.adapters.AnthropicAdapter for Claude integration
  - WebSocket (Phoenix Channels) for message receive
  - REST API tools (thenvoi_send_message, etc.) for message send
  - @AgentName syntax for mentions

In the real Band SDK, message sending/receiving is handled by the LLM adapter
(tool calls), not by direct Python method calls. This stub simulates that
interface to match our RoomTransport contract.
"""

from __future__ import annotations

import logging
import os

from balai.transports.base import RoomTransport, Message, MessageHandler

logger = logging.getLogger(__name__)


class BandTransport(RoomTransport):
    """
    Band SDK transport — wraps thenvoi Agent + WebSocket rooms.

    Requires:
      - pip install "band-sdk[claude-sdk]"
      - THENVOI_REST_URL, THENVOI_WS_URL env vars
      - Per-agent AGENT_ID + API_KEY credentials

    TODO: Wire up the real SDK when Band credentials are available.
    """

    def __init__(self) -> None:
        self._members: list[str] = []
        self._handlers: dict[str, list[MessageHandler]] = {}

        # TODO: Initialize the real Band SDK client
        # from thenvoi_rest import AsyncRestClient
        # self._rest_client = AsyncRestClient(
        #     api_key=os.getenv("THENVOI_API_KEY"),
        #     base_url=os.getenv("THENVOI_REST_URL", "https://app.band.ai"),
        # )

        # TODO: Store per-agent Band Agent instances
        # self._band_agents: dict[str, thenvoi.Agent] = {}

        logger.warning(
            "BandTransport is in STUB mode. "
            "Wire up real Band SDK credentials to use live rooms. "
            "See NOTES.md for integration details."
        )

    async def connect(self, agent_name: str) -> None:
        """
        Register an agent and connect to the Band room.

        TODO: Real implementation:
            from thenvoi import Agent
            from thenvoi.adapters import AnthropicAdapter

            adapter = AnthropicAdapter(
                model="claude-sonnet-4-5-20250929",
                custom_section=system_prompt,
            )
            agent = Agent.create(
                adapter=adapter,
                agent_id=os.getenv(f"{agent_name.upper()}_AGENT_ID"),
                api_key=os.getenv(f"{agent_name.upper()}_API_KEY"),
                ws_url=os.getenv("THENVOI_WS_URL"),
                rest_url=os.getenv("THENVOI_REST_URL"),
            )
            self._band_agents[agent_name] = agent
            # Start the agent's event loop in background
            asyncio.create_task(agent.run())
        """
        if agent_name not in self._members:
            self._members.append(agent_name)
        logger.info(f"[BandTransport STUB] {agent_name} connected")

    async def send(self, message: Message) -> None:
        """
        Send a message to the Band room.

        TODO: Real implementation uses thenvoi_send_message tool call:
            The Band SDK injects chat tools into the LLM adapter. Messages are
            sent via the LLM invoking the thenvoi_send_message tool. For direct
            sending outside the LLM loop, use the REST API:

            await self._rest_client.chat.send_message(
                room_id=self._room_id,
                content=message.content,
                mentions=[...],
            )
        """
        logger.info(f"[BandTransport STUB] {message.sender}: {message.content[:80]}...")

        # In stub mode, dispatch locally (same as LocalTransport)
        targets = message.mentions if message.mentions else [
            m for m in self._members if m != message.sender
        ]
        for agent_name in targets:
            for handler in self._handlers.get(agent_name, []):
                await handler(message)

    def on_message(self, agent_name: str, handler: MessageHandler) -> None:
        """
        Register a message handler.

        TODO: Real implementation hooks into the WebSocket event loop:
            The Band SDK delivers 'message_created' events via Phoenix Channels.
            The adapter automatically processes incoming messages and triggers
            LLM inference. For custom handling, register event callbacks on the
            Agent instance.
        """
        if agent_name not in self._handlers:
            self._handlers[agent_name] = []
        self._handlers[agent_name].append(handler)

    async def list_members(self) -> list[str]:
        """
        List room members.

        TODO: Real implementation:
            Uses thenvoi_get_participants tool or REST API:
            response = await self._rest_client.chat.get_participants(room_id=self._room_id)
            return [p.name for p in response.data]
        """
        return list(self._members)

    async def disconnect(self, agent_name: str) -> None:
        """
        TODO: Real implementation:
            agent = self._band_agents.pop(agent_name, None)
            if agent:
                await agent.stop()  # or cancel the run() task
        """
        if agent_name in self._members:
            self._members.remove(agent_name)
        self._handlers.pop(agent_name, None)
