/** Query-key factory, one place so mutations and socket events invalidate precisely. */
export const queryKeys = {
  profile: ["profile"] as const,
  pickups: {
    all: ["pickups"] as const,
    list: () => [...queryKeys.pickups.all, "list"] as const,
    detail: (id: string) => [...queryKeys.pickups.all, "detail", id] as const,
    offers: (id: string) => [...queryKeys.pickups.all, "offers", id] as const,
    tracking: (id: string) => [...queryKeys.pickups.all, "tracking", id] as const,
    reminder: () => [...queryKeys.pickups.all, "reminder"] as const,
  },
  jobs: {
    all: ["jobs"] as const,
    open: () => [...queryKeys.jobs.all, "open"] as const,
    assigned: () => [...queryKeys.jobs.all, "assigned"] as const,
    history: () => [...queryKeys.jobs.all, "history"] as const,
  },
  rewards: {
    balance: ["rewards", "balance"] as const,
    history: ["rewards", "history"] as const,
  },
  notifications: ["notifications"] as const,
  scans: {
    all: ["scans"] as const,
    list: () => [...queryKeys.scans.all, "list"] as const,
    detail: (id: string) => [...queryKeys.scans.all, "detail", id] as const,
  },
  collectors: (filters: object) => ["collectors", filters] as const,
  referrals: ["referrals"] as const,
  payments: ["payments"] as const,
  catalog: ["catalog"] as const,
  complaints: ["complaints"] as const,
  chat: {
    thread: (userId: string) => ["chat", userId] as const,
    unread: ["chat", "unread"] as const,
  },
  route: {
    active: ["route", "active"] as const,
    suggested: ["route", "suggested"] as const,
  },
  stock: ["stock"] as const,
  handovers: ["handovers"] as const,
};
