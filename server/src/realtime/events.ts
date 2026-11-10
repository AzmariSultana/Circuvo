export const PICKUP_STATUS_EVENT = "pickup:status";
export const PICKUP_OFFER_CREATED_EVENT = "pickup:offer-created";
export const JOB_ASSIGNED_EVENT = "job:assigned";
export const PICKUP_CLAIMED_EVENT = "pickup:claimed";
export const SUPPORT_MESSAGE_EVENT = "support:message";
export const SUPPORT_THREAD_UPDATED_EVENT = "support:thread-updated";

/** Every connected collector auto-joins this room so the open-jobs board can be told live when a pickup is claimed. */
export const OPEN_JOBS_ROOM = "jobs:open";

/** Every connected admin auto-joins this room to receive live customer support chat updates. */
export const ADMIN_SUPPORT_ROOM = "admin:support";
