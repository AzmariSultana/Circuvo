// Bangladesh Standard Time is a fixed UTC+6 offset with no DST, so a plain
// millisecond shift is safe here — no timezone database needed.
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

export function startOfTodayInDhaka(): Date {
  // Shift "now" by the Dhaka offset so its UTC calendar fields read as
  // Dhaka's wall-clock date, take midnight in that shifted frame, then shift
  // back to get the true UTC instant for Dhaka midnight. Using the server
  // process's own calendar day (typically UTC) here would treat today's
  // 12am-6am Dhaka pickups as still-future up to 6 hours after they've
  // actually passed, since UTC midnight lands at 6am Dhaka time.
  const dhakaWallClock = new Date(Date.now() + DHAKA_OFFSET_MS);
  const dhakaMidnightWallClock = Date.UTC(
    dhakaWallClock.getUTCFullYear(),
    dhakaWallClock.getUTCMonth(),
    dhakaWallClock.getUTCDate(),
  );
  return new Date(dhakaMidnightWallClock - DHAKA_OFFSET_MS);
}

export function startOfTomorrowInDhaka(): Date {
  return new Date(startOfTodayInDhaka().getTime() + 24 * 60 * 60 * 1000);
}

/** Dhaka calendar day ("YYYY-MM-DD") for an instant — use for any per-day grouping. */
export function dhakaDayKey(date: Date): string {
  return new Date(date.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}
