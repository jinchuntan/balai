"use client";

import { createContext, useContext } from "react";
import type { BalaiRoomContextValue } from "./types";

export const BalaiRoomContext = createContext<BalaiRoomContextValue | null>(null);

export function useBalaiRoom(): BalaiRoomContextValue {
  const ctx = useContext(BalaiRoomContext);
  if (!ctx) throw new Error("useBalaiRoom must be used within a BalaiRoomProvider");
  return ctx;
}
