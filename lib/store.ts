import type { Call } from "@/lib/calls";
import type { ApiRecord } from "@/lib/cmc";

export type ApiLogEntry = ApiRecord & { label: string; at: number };

/**
 * The one place call history is persisted. Today: this browser's localStorage.
 * Swap these functions for Supabase (per-user rows) without touching the UI.
 */
export interface CallStore {
  loadCalls(): Call[];
  saveCalls(calls: Call[]): void;
  loadApiLog(): ApiLogEntry[];
  saveApiLog(log: ApiLogEntry[]): void;
}

const CALLS_KEY = "callsheet.calls.v1";
const LOG_KEY = "callsheet.api.v1";

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}

/** Large CMC payloads are trimmed so localStorage stays under quota. */
function trim(r: unknown) {
  return JSON.stringify(r).length > 6000 ? { truncated: "response trimmed for local storage" } : r;
}

export const localCallStore: CallStore = {
  loadCalls: () => read<Call[]>(CALLS_KEY, []),
  saveCalls: (calls) => localStorage.setItem(CALLS_KEY, JSON.stringify(calls)),
  loadApiLog: () => read<ApiLogEntry[]>(LOG_KEY, []),
  saveApiLog: (log) => localStorage.setItem(LOG_KEY, JSON.stringify(log.map((x) => ({ ...x, response: trim(x.response) })))),
};

export const callStore: CallStore = localCallStore;
