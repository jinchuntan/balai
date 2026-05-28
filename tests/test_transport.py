"""Tests for LocalTransport."""

import asyncio
import pytest

from balai.transports.local import LocalTransport
from balai.transports.base import Message


@pytest.mark.asyncio
async def test_connect_and_list():
    t = LocalTransport()
    await t.connect("Penghulu")
    await t.connect("Resident A")
    members = await t.list_members()
    assert "Penghulu" in members
    assert "Resident A" in members


@pytest.mark.asyncio
async def test_broadcast():
    """Messages without mentions go to everyone except sender."""
    t = LocalTransport()
    await t.connect("Penghulu")
    await t.connect("Resident A")
    await t.connect("Resident B")

    received: list[Message] = []

    async def handler(msg: Message):
        received.append(msg)

    t.on_message("Resident A", handler)
    t.on_message("Resident B", handler)

    await t.send(Message(sender="Penghulu", content="Hello everyone"))
    assert len(received) == 2


@pytest.mark.asyncio
async def test_mention_only_delivers_to_mentioned():
    """@mention should only deliver to the mentioned agent."""
    t = LocalTransport()
    await t.connect("Penghulu")
    await t.connect("Resident A")
    await t.connect("Resident B")

    a_msgs: list[Message] = []
    b_msgs: list[Message] = []

    t.on_message("Resident A", lambda m: a_msgs.append(m) or asyncio.sleep(0))
    t.on_message("Resident B", lambda m: b_msgs.append(m) or asyncio.sleep(0))

    await t.send(Message(
        sender="Penghulu",
        content="@Resident A please respond",
        mentions=["Resident A"],
    ))

    assert len(a_msgs) == 1
    assert len(b_msgs) == 0


@pytest.mark.asyncio
async def test_disconnect():
    t = LocalTransport()
    await t.connect("A")
    await t.connect("B")
    await t.disconnect("A")
    members = await t.list_members()
    assert "A" not in members
    assert "B" in members


@pytest.mark.asyncio
async def test_history():
    t = LocalTransport()
    await t.connect("A")
    await t.send(Message(sender="A", content="msg1"))
    await t.send(Message(sender="A", content="msg2"))
    assert len(t.history) == 2
    assert t.history[0].content == "msg1"
