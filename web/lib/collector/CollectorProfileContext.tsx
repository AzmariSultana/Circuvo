"use client";

import * as React from "react";
import type { UserProfile } from "@/lib/api/users";

type CollectorProfileContextValue = {
  profile: UserProfile | null;
  isProfileLoading: boolean;
  refetchProfile: () => void;
};

const CollectorProfileContext = React.createContext<CollectorProfileContextValue | null>(null);

export function CollectorProfileProvider({
  value,
  children,
}: {
  value: CollectorProfileContextValue;
  children: React.ReactNode;
}) {
  return <CollectorProfileContext.Provider value={value}>{children}</CollectorProfileContext.Provider>;
}

export function useCollectorProfile(): CollectorProfileContextValue {
  const ctx = React.useContext(CollectorProfileContext);
  if (!ctx) {
    throw new Error("useCollectorProfile must be used within a CollectorProfileProvider");
  }
  return ctx;
}
