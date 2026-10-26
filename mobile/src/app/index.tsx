import { Redirect, type Href } from "expo-router";

import { sessionDestination, useAuth, type SessionDestination } from "@/features/auth/AuthProvider";

const HOME: Record<SessionDestination, Href> = {
  auth: "/welcome",
  verify: "/verify-email",
  user: "/home",
  collector: "/collector",
  webOnly: "/web-only",
};

/** Entry point: every guard change lands here and is routed to the session's home. */
export default function Index() {
  const { status, user } = useAuth();
  return <Redirect href={HOME[sessionDestination(status, user)]} />;
}
