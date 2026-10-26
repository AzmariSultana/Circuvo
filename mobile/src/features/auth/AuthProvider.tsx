import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import * as authApi from "@/api/auth";
import { onUnauthorized } from "@/api/client";
import type { AuthUser } from "@/api/types";
import { clearCsrfToken, loadCsrfToken } from "@/lib/csrf";
import { queryClient } from "@/lib/queryClient";
import { disconnectSocket } from "@/lib/socket";

export type SessionStatus = "restoring" | "signedIn" | "signedOut";

interface AuthContextValue {
  status: SessionStatus;
  user: AuthUser | null;
  signIn: (input: authApi.LoginInput) => Promise<AuthUser>;
  signUp: (input: authApi.SignupInput) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  /** Replace the cached user, e.g. after email verification returns a fresh copy. */
  setUser: (user: AuthUser) => void;
  reloadUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<SessionStatus>("restoring");

  const applyUser = useCallback((next: AuthUser | null) => {
    setUserState(next);
    setStatus(next ? "signedIn" : "signedOut");
  }, []);

  const clearSession = useCallback(async () => {
    applyUser(null);
    disconnectSocket();
    queryClient.clear();
    await clearCsrfToken();
  }, [applyUser]);

  useEffect(() => {
    let active = true;
    void (async () => {
      await loadCsrfToken();
      const current = await authApi.getCurrentUser().catch(() => null);
      if (active) applyUser(current);
    })();
    return () => {
      active = false;
    };
  }, [applyUser]);

  useEffect(() => onUnauthorized(() => void clearSession()), [clearSession]);

  const signIn = useCallback(
    async (input: authApi.LoginInput) => {
      const { user: signedIn } = await authApi.login(input);
      applyUser(signedIn);
      return signedIn;
    },
    [applyUser],
  );

  const signUp = useCallback(
    async (input: authApi.SignupInput) => {
      const { user: created } = await authApi.signup(input);
      applyUser(created);
      return created;
    },
    [applyUser],
  );

  const signOut = useCallback(async () => {
    // Mirror the web: only drop local state once the server has cleared the cookies,
    // otherwise a still-valid cookie would silently sign the user back in.
    await authApi.logout();
    await clearSession();
  }, [clearSession]);

  const reloadUser = useCallback(async () => {
    applyUser(await authApi.getCurrentUser());
  }, [applyUser]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, signIn, signUp, signOut, setUser: applyUser, reloadUser }),
    [status, user, signIn, signUp, signOut, applyUser, reloadUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth() must be used inside <AuthProvider>");
  return ctx;
}

export type SessionDestination = "auth" | "verify" | "user" | "collector" | "webOnly";

/** Where a session belongs — drives the route guards in the root layout. */
export function sessionDestination(status: SessionStatus, user: AuthUser | null): SessionDestination {
  if (status !== "signedIn" || !user) return "auth";
  if (!user.isEmailVerified) return "verify";
  if (user.role === "USER") return "user";
  if (user.role === "COLLECTOR") return "collector";
  return "webOnly";
}
