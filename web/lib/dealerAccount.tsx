"use client";

import * as React from "react";

/** Lets the dealer profile page re-check approval after a save (which can lock or unlock the portal). */
export const DealerAccountContext = React.createContext<{ refetchAccount: () => void }>({ refetchAccount: () => undefined });

export function useDealerAccount() {
  return React.useContext(DealerAccountContext);
}
