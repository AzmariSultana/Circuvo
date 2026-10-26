import { useSyncExternalStore } from "react";

/**
 * Collectors a household wants to offer a pickup to first (server allows up to 5).
 * Shared between the directory and the request form, which can be opened in either order.
 */
export const MAX_PREFERRED = 5;

export interface PreferredCollector {
  id: string;
  fullName: string;
}

let selected: PreferredCollector[] = [];
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export const preferredCollectors = {
  toggle(collector: PreferredCollector) {
    const exists = selected.some((c) => c.id === collector.id);
    if (!exists && selected.length >= MAX_PREFERRED) return;
    selected = exists ? selected.filter((c) => c.id !== collector.id) : [...selected, collector];
    emit();
  },
  /** Replaces the selection, keeping at most MAX_PREFERRED. */
  set(collectors: PreferredCollector[]) {
    selected = collectors.slice(0, MAX_PREFERRED);
    emit();
  },
  clear() {
    selected = [];
    emit();
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePreferredCollectors(): PreferredCollector[] {
  return useSyncExternalStore(subscribe, () => selected);
}
