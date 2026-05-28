"""Base agent class — wraps Claude API + RoomTransport."""

from __future__ import annotations

import os
import logging
from typing import Any

import anthropic

from balai.transports.base import RoomTransport, Message

logger = logging.getLogger(__name__)


class BalaiAgent:
    """
    A Balai agent: has a name, a system prompt (mandate), and talks via RoomTransport.
    Reasoning is powered by the Anthropic Claude API.
    """

    def __init__(
        self,
        name: str,
        role: str,
        system_prompt: str,
        transport: RoomTransport,
        model: str | None = None,
        max_tokens: int = 1024,
    ) -> None:
        self.name = name
        self.role = role
        self.system_prompt = system_prompt
        self.transport = transport
        self.model = model or os.getenv("BALAI_MODEL", "claude-sonnet-4-5-20250514")
        self.max_tokens = max_tokens
        self._conversation: list[dict[str, str]] = []
        self._client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from env

    async def join(self) -> None:
        """Connect to the room and register message handler."""
        await self.transport.connect(self.name)
        self.transport.on_message(self.name, self._handle_message)
        logger.info(f"[{self.name}] joined the Balai room")

    async def _handle_message(self, message: Message) -> None:
        """Receive a message, think with Claude, and respond."""
        # Add the incoming message to conversation history
        self._conversation.append({
            "role": "user",
            "content": f"[{message.sender}]: {message.content}",
        })

        # Call Claude
        response_text = await self._think()

        # Add our response to history
        self._conversation.append({
            "role": "assistant",
            "content": response_text,
        })

        # Send response to the room
        await self.transport.send(Message(
            sender=self.name,
            content=response_text,
            mentions=[message.sender],  # reply to whoever spoke to us
            metadata={"role": self.role},
        ))

    async def _think(self) -> str:
        """Call Claude API with the agent's system prompt and conversation."""
        try:
            response = self._client.messages.create(
                model=self.model,
                max_tokens=self.max_tokens,
                system=self.system_prompt,
                messages=self._conversation,
            )
            return response.content[0].text
        except Exception as e:
            logger.error(f"[{self.name}] Claude API error: {e}")
            return f"[{self.name} encountered an error and cannot respond at this time.]"

    async def speak(self, content: str, mentions: list[str] | None = None) -> None:
        """Proactively send a message (not in response to another)."""
        self._conversation.append({
            "role": "assistant",
            "content": content,
        })
        await self.transport.send(Message(
            sender=self.name,
            content=content,
            mentions=mentions or [],
            metadata={"role": self.role},
        ))

    def inject_context(self, content: str) -> None:
        """Add context to the agent's conversation without sending to room.
        Useful for injecting data like cost-split results."""
        self._conversation.append({
            "role": "user",
            "content": f"[SYSTEM]: {content}",
        })
