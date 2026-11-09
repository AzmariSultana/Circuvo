"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { currentPortal, portalForRole, rememberPortal, type Portal } from "../portal";
import {
  getCurrentUser,
  login as apiLogin,
  logout as apiLogout,
  signup as apiSignup,
  refreshSession,
  type AuthUser,
  type LoginInput,
  type SignupInput,
  type Role,
  type AccountType,
} from "../api/auth";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<AuthUser>;
  signup: (input: SignupInput, botToken?: string | null) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refetchUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const pathname = usePathname();
  // Each portal (household / collector / admin / government) has its own
  // session. Moving to another portal in the same tab loads that portal's user.
  const portal = useMemo(() => currentPortal(), [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Which portal `user` belongs to; until it matches the page's portal we're still loading.
  const [loadedPortal, setLoadedPortal] = useState<Portal | null>(null);

  const restoreSession = useCallback(async (forPortal: Portal) => {
    try {
      const current = await getCurrentUser();
      setUser(current);
      if (current) rememberPortal(portalForRole(current.role));
    } catch {
      setUser(null);
    } finally {
      setLoadedPortal(forPortal);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession(portal);
  }, [restoreSession, portal]);

  const portalReady = loadedPortal === portal;

  const login = useCallback(async (input: LoginInput) => {
    const { user: loggedInUser } = await apiLogin(input);
    rememberPortal(portalForRole(loggedInUser.role));
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const signup = useCallback(async (input: SignupInput, botToken?: string | null) => {
    const { user: newUser } = await apiSignup(input, botToken);
    rememberPortal(portalForRole(newUser.role));
    setUser(newUser);
    return newUser;
  }, []);

  const logout = useCallback(async () => {
    // Only clear local state once the server confirms the auth cookies were
    // actually cleared. Clearing local state on a failed request would show
    // a "logged out" UI while a still-valid session cookie sits in the
    // browser, silently re-authenticating the user on their next visit.
    // Sign out of this user's own portal only; other portals stay signed in.
    await apiLogout(user ? portalForRole(user.role) : undefined);
    setUser(null);
  }, [user]);

  const refetchUser = useCallback(async () => {
    const current = await getCurrentUser();
    setUser(current);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: portalReady ? user : null,
      isLoading: isLoading || !portalReady,
      login,
      signup,
      logout,
      refetchUser,
    }),
    [user, isLoading, portalReady, login, signup, logout, refetchUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth() must be called within an <AuthProvider>");
  }
  return ctx;
}

/**
 * Safe navigation helper: waits for the router to be fully mounted
 * before dispatching any replace action.
 */
function useSafeRouter() {
  const router = useRouter();
  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const safeReplace = useCallback(
    (href: string) => {
      // requestAnimationFrame fires after paint, guaranteeing router is initialized.
      requestAnimationFrame(() => {
        if (isMounted.current) {
          router.replace(href);
        }
      });
    },
    [router],
  );

  return { router, safeReplace };
}

function useRequireAuth(redirectTo = "/login"): AuthContextValue {
  const auth = useAuth();
  const { safeReplace } = useSafeRouter();

  useEffect(() => {
    if (!auth.isLoading && !auth.user) {
      safeReplace(redirectTo);
    }
  }, [auth.isLoading, auth.user, redirectTo, safeReplace]);

  return auth;
}

export function useRequireRole(
  allowedRoles: Role[],
  options?: { loginRedirectTo?: string; forbiddenRedirectTo?: string; allowedAccountTypes?: AccountType[] },
): AuthContextValue {
  const auth = useRequireAuth(options?.loginRedirectTo ?? "/login");
  const { safeReplace } = useSafeRouter();
  const forbiddenRedirectTo = options?.forbiddenRedirectTo ?? "/";

  useEffect(() => {
    if (!auth.isLoading && auth.user) {
      if (!auth.user.isEmailVerified) {
        safeReplace("/verify-email");
      } else if (!allowedRoles.includes(auth.user.role)) {
        safeReplace(forbiddenRedirectTo);
      } else if (
        options?.allowedAccountTypes &&
        auth.user.accountType &&
        !options.allowedAccountTypes.includes(auth.user.accountType)
      ) {
        safeReplace(forbiddenRedirectTo);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.isLoading, auth.user, forbiddenRedirectTo, safeReplace]);

  return auth;
}

async function trySilentRefresh(): Promise<boolean> {
  return refreshSession();
}
