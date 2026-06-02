"use client";

import { BalaiRoomProvider, useBalaiRoom } from "./components/BalaiRoomProvider";
import HeroState from "./components/HeroState";
import BalaiShell from "./components/BalaiShell";

function BalaiRoomContent() {
  const { status } = useBalaiRoom();

  if (status === "idle") {
    return <HeroState />;
  }

  return <BalaiShell />;
}

export default function BalaiRoom() {
  return (
    <BalaiRoomProvider>
      <BalaiRoomContent />
    </BalaiRoomProvider>
  );
}
