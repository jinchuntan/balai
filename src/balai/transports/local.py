"""LocalTransport — in-process event bus that mimics a Band room."""

from __future__ import annotations

import asyncio
from collections import defaultdict

from balai.transports.base import RoomTransport, Message, MessageHandler


class LocalTransport(RoomTransport):
    """
    In-process event bus for TRANSPORT=local mode.

    Features:
      • Ordered delivery (messages dispatched in send order)
      • @mention filtering: handlers only fire if the message mentions
        their agent OR is a broadcast (no mentions)
      • Zero external dependencies
    """

    def __init__(self) -> None:
        self._members: list[str] = []
        self._handlers: dict[str, list[MessageHandler]] = defaultdict(list)
        self._history: list[Message] = []
        self._lock = asyncio.Lock()

    async def connect(self, agent_name: str) -> None:
        async with self._lock:
            if agent_name not in self._members:
                self._members.append(agent_name)

    async def send(self, message: Message) -> None:
        async with self._lock:
            self._history.append(message)

        # Dispatch to handlers: if mentions exist, only deliver to mentioned agents.
        # Otherwise broadcast to everyone except the sender.
        targets = message.mentions if message.mentions else [
            m for m in self._members if m != message.sender
        ]

        for agent_name in targets:
            for handler in self._handlers.get(agent_name, []):
                await handler(message)

    def on_message(self, agent_name: str, handler: MessageHandler) -> None:
        self._handlers[agent_name].append(handler)

    async def list_members(self) -> list[str]:
        return list(self._members)

    async def disconnect(self, agent_name: str) -> None:
        async with self._lock:
            if agent_name in self._members:
                self._members.remove(agent_name)
            self._handlers.pop(agent_name, None)

    @property
    def history(self) -> list[Message]:
        """Read-only access to message history (for UI / debugging)."""
        return list(self._history)
