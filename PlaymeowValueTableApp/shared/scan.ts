import type { ReadyValues, Values } from './api';
import { cellPath } from './values';

export const START_CONDITIONS = ['any', 'eq'] as const;
export const NEXT_CONDITIONS = ['changed', 'unchanged', 'inc', 'dec', 'eq', 'incBy', 'decBy'] as const;
export type StartCondition = (typeof START_CONDITIONS)[number];
export type NextCondition = (typeof NEXT_CONDITIONS)[number];

export type ScanError = 'not-ready' | 'no-scan' | 'stale' | 'need-value' | 'bad-condition';

export interface ScanSession {
  epoch: number;
  values: Map<string, number>;
}

export interface ScanHit {
  path: string;
  previous: number;
  current: number;
}

/** The session to keep after the call (null clears it), plus either the hits or an error. */
export type ScanResult =
  | { session: ScanSession; hits: ScanHit[]; error?: undefined }
  | { session: ScanSession | null; error: ScanError; hits?: undefined };

const NEEDS_VALUE: readonly string[] = ['eq', 'incBy', 'decBy'];

const TESTS: Record<NextCondition, (prev: number, cur: number, x: number) => boolean> = {
  changed: (p, c) => c !== p,
  unchanged: (p, c) => c === p,
  inc: (p, c) => c > p,
  dec: (p, c) => c < p,
  eq: (_, c, x) => c === x,
  incBy: (p, c, x) => Math.abs(c - p - x) < 1e-9,
  decBy: (p, c, x) => Math.abs(p - c - x) < 1e-9,
};

const isNext = (c: string): c is NextCondition => Object.hasOwn(TESTS, c);

// Mirrors the mod's GameState.TryNumber: .NET double.TryParse with NumberStyles.Float, finite only.
const NUMBER = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/;

function parseNumber(s: string | undefined): number | null {
  if (s === undefined || !NUMBER.test(s)) return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

// Field-major order (unlike the row-major value table), so hits of one field sit together in the capped list.
function candidates(values: ReadyValues): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of values.tables) for (const f of t.fields) {
    if (f.id === 'id' || !f.numeric) continue;
    for (const r of t.rows) {
      const v = parseNumber(r.cells[f.id]);
      if (v !== null) out.set(cellPath(t.id, f.id, r.id), v);
    }
  }
  return out;
}

const finite = (x: number | null) => (x !== null && Number.isFinite(x) ? x : null);

/** Starts a session from a snapshot: "any" keeps every numeric cell, "eq" those equal to x. An error keeps the current session. */
export function scanStart(session: ScanSession | null, values: Values, condition: string, x: number | null): ScanResult {
  const v = finite(x);
  if (!values.ready) return { session, error: 'not-ready' };
  if (condition !== 'any' && condition !== 'eq') return { session, error: 'bad-condition' };
  if (condition === 'eq' && v === null) return { session, error: 'need-value' };
  const kept = new Map<string, number>();
  for (const [path, cur] of candidates(values)) if (condition === 'any' || cur === v) kept.set(path, cur);
  return {
    session: { epoch: values.epoch, values: kept },
    hits: [...kept].map(([path, cur]) => ({ path, previous: cur, current: cur })),
  };
}

/** Narrows a session against a newer snapshot; a cell missing from the snapshot is dropped. */
export function scanNext(session: ScanSession | null, values: Values, condition: string, x: number | null): ScanResult {
  const v = finite(x);
  if (!values.ready) return { session, error: 'not-ready' };
  if (!session) return { session: null, error: 'no-scan' };
  if (session.epoch !== values.epoch) return { session: null, error: 'stale' };
  if (NEEDS_VALUE.includes(condition) && v === null) return { session, error: 'need-value' };
  if (!isNext(condition)) return { session, error: 'bad-condition' };
  const test = TESTS[condition];
  const now = candidates(values);
  const kept = new Map<string, number>();
  const hits: ScanHit[] = [];
  for (const [path, prev] of session.values) {
    const cur = now.get(path);
    if (cur === undefined || !test(prev, cur, v ?? 0)) continue;
    kept.set(path, cur);
    hits.push({ path, previous: prev, current: cur });
  }
  return { session: { epoch: session.epoch, values: kept }, hits };
}
