export const PICKUP_STATUS_EVENT = "pickup:status";
export const PICKUP_OFFER_CREATED_EVENT = "pickup:offer-created";
export const JOB_ASSIGNED_EVENT = "job:assigned";
export const PICKUP_CLAIMED_EVENT = "pickup:claimed";

/** Every connected collector auto-joins this room so the open-jobs board can be told live when a pickup is claimed. */
export const OPEN_JOBS_ROOM = "jobs:open";
