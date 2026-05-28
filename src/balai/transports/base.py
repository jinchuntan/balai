"""RoomTransport — the single interface for all agent-to-agent communication."""

from __future__ import annotations

import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Callable, Awaitable


@dataclass(frozen=True)
class Message:
    """A message in a Balai room."""

    sender: str  # agent name / role
    content: str
    room: str = "balai"
    mentions: list[str] = field(default_factory=list)  # @mentioned agent names
    timestamp: float = field(default_factory=time.time)
    metadata: dict = field(default_factory=dict)  # arbitrary payload (e.g. quotes, tables)


# Type alias for message callbacks
MessageHandler = Callable[[Message], Awaitable[None]]


class RoomTransport(ABC):
    """
    Abstract transport for the Balai room.

    Two implementations:
      • LocalTransport  — in-process event bus, zero external deps
      • BandTransport   — wraps the real Band (Thenvoi) SDK
    """

    @abstractmethod
    async def connect(self, agent_name: str) -> None:
        """Register an agent on the transport and join the room."""

    @abstractmethod
    async def send(self, message: Message) -> None:
        """Send a message to the room. Mentions are in message.mentions."""

    @abstractmethod
    def on_message(self, agent_name: str, handler: MessageHandler) -> None:
        """Register a callback for when *agent_name* receives a message (or is @mentioned)."""

    @abstractmethod
    async def list_members(self) -> list[str]:
        """Return names of all connected agents."""

    async def disconnect(self, agent_name: str) -> None:
        """Optionally disconnect an agent. Default is a no-op."""
