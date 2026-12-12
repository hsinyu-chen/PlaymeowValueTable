import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import type {
  GameState, LogReply, PinArgs, ReadyValues, SetArgs, Sources, Transform, TransformArgs, Values,
} from '../../shared/api';
import { NEXT_CONDITIONS, START_CONDITIONS, type ScanHit, type ScanSession, scanNext, scanStart } from '../../shared/scan';
import {
  ABSOLUTE_SOURCE, type TransformEdit, type ValueIndex, buildIndex, cellPath, cells, describeLogSource, describeSource, fieldKey,
  fieldTitle, logMatches, pathParts, startingExcluded, transformArgs, valueMatches,
} from '../../shared/values';
import { GameError, callGame, listGames } from './pipe';
import { ERROR_TEXT, sourceText } from './texts';

const LOG_TEXT_MAX = 120;

const SCOPE = 'Only for Playmeow-engine games running the PlaymeowValueTable BepInEx mod.';

const server = new McpServer(
  { name: 'playmeow', version: '0.2.0' },
  {
    instructions: [
      `${SCOPE} Use these tools only when the user asks to inspect or change in-game values of such a game; not for anything else.`,
      'They read values, write sources and the write log, and they change things: set or lock a cell, pin it, or put a multiplier or a script on a field. ' +
        'A multiplier or a script applies to every row of its field and persists for that game install, as do locks and pins.',
      'For a request like "make money come in 10x faster":',
      '1. find_values with the field\'s title in the game\'s own language (titles come from the game data, e.g. 金錢 for money in a Chinese game). Results are grouped by field.',
      '2. inspect_field on the field before changing anything: its values, its current transform, locks, pins and write sources.',
      '3. Check the write sources. A multiplier acts only on the game\'s "self ± …" writes (the relative sources): with inc 10, every gain is 10 times larger. ' +
        'If the field has no relative sources (it is only ever set outright or recomputed), a multiplier does nothing: use set_value or set_lock instead. ' +
        'Exclude relative sources that should not scale.',
      '4. Use a script (a C# expression whose value is written) for anything else, e.g. a floor, or acting on direct sets and recomputes.',
      'Tell the user what you changed and how to undo it (set_transform with effect "none", set_lock off, pin off). Values written by set_value reach the save within seconds.',
    ].join('\n'),
  },
);

const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;
const WRITE = { readOnlyHint: false, destructiveHint: true, openWorldHint: false } as const;
/** Scan sessions and their latest hits by game id; each client owns its own, so this process keeps them. */
const scans = new Map<string, { session: ScanSession; hits: ScanHit[] }>();
const game = z.string().optional().describe('Game id from list_games. Optional when exactly one game is running.');
const fieldArg = z.string().describe('Field key "<table>.<field>", i.e. the middle of a path db.<table>.<field>.<row>.');
const pathArg = z.string().describe('Cell path db.<table>.<field>.<row>, from find_values or inspect_field.');

type Result = { content: { type: 'text'; text: string }[]; isError?: boolean };
const ok = (data: unknown): Result => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });
const fail = (text: string): Result => ({ content: [{ type: 'text', text }], isError: true });

/** Runs a tool body; game and pipe failures become error results instead of protocol errors. */
async function guarded(body: () => Promise<Result>): Promise<Result> {
  try {
    return await body();
  } catch (e) {
    if (e instanceof GameError) return fail(e.message);
    throw e;
  }
}

/** The named game, or the only running one. */
function resolveGame(requested: string | undefined): string {
  const running = listGames();
  for (const g of scans.keys()) if (!running.includes(g)) scans.delete(g);
  const list = running.length ? running.join(', ') : 'none';
  if (requested !== undefined) {
    if (running.includes(requested)) return requested;
    throw new GameError(`Game "${requested}" is not running. Running games: ${list}.`);
  }
  if (running.length === 1) return running[0];
  throw new GameError(`Pass "game": ${running.length} games are running (${list}).`);
}

async function readyValues(g: string): Promise<ReadyValues> {
  const v = await callGame<Values>(g, 'values');
  if (!v.ready) throw new GameError(`The game's data is not ready (${ERROR_TEXT['not-ready']}).`);
  return v;
}

/** The field's table index, or an error naming the expected key shape. */
function knownField(idx: ValueIndex, field: string) {
  const [table = '', name = ''] = field.split('.');
  const t = Object.hasOwn(idx, table) ? idx[table] : undefined;
  const f = t && Object.hasOwn(t.fields, name) ? t.fields[name] : undefined;
  if (field.split('.').length !== 2 || !t || !f)
    throw new GameError(`Unknown field key "${field}". Use find_values to get a path db.<table>.<field>.<row>; the key is "<table>.<field>".`);
  return { table: t.table, field: f };
}

/** The cell's current value, or an error when the path names no cell. */
function knownCell(values: ReadyValues, path: string): string {
  const [db, table = '', field = '', row = '', ...rest] = path.split('.');
  const idx = buildIndex(values);
  const t = db === 'db' && !rest.length && Object.hasOwn(idx, table) ? idx[table] : undefined;
  const r = t && Object.hasOwn(t.rows, row) ? t.rows[row] : undefined;
  if (!r || !Object.hasOwn(r.cells, field))
    throw new GameError(`No cell "${path}". Use find_values or inspect_field to get a path db.<table>.<field>.<row>.`);
  return r.cells[field];
}

const cut = (s: string | null) => (s !== null && s.length > LOG_TEXT_MAX ? s.slice(0, LOG_TEXT_MAX) + '…' : s);

/** "inactive" when the script acts on no write (it does not compile or applies to none of the field's sources), "failing" after failed runs. */
const scriptState = (t: Transform) => (t.script?.inactive || t.appliesToNone ? 'inactive' : t.script?.errors ? 'failing' : 'active');

/** A transform as tools show it: the effect, its filter, and whether it acts on direct sets / recomputes. */
function transformView(t: Transform | undefined) {
  if (!t) return null;
  const base = {
    excluded: t.excluded.filter(k => k !== ABSOLUTE_SOURCE),
    appliesToNone: t.appliesToNone,
  };
  return t.script
    ? { effect: 'script' as const, script: t.script.source, status: scriptState(t), inactive: t.script.inactive, errors: t.script.errors,
        lastError: t.script.lastError, directSets: !t.excluded.includes(ABSOLUTE_SOURCE), ...base }
    : { effect: 'multiplier' as const, inc: t.multiplier.inc, dec: t.multiplier.dec, ...base };
}

server.registerTool(
  'list_games',
  {
    description: `${SCOPE} Lists the running games as ids "<ProcessName>-<pid>".`,
    inputSchema: z.object({}),
    annotations: READ_ONLY,
  },
  async () => ok({ games: listGames() }),
);

server.registerTool(
  'find_values',
  {
    description:
      `${SCOPE} Searches numeric db cells by table, row or field title/id or path (case-insensitive) and groups the matches by field. ` +
      'Each field lists its key "<table>.<field>", titles, how the game writes it, whether it has a multiplier or a script, ' +
      'and its matching cells (path db.<table>.<field>.<row>, row, value, lock, pin).',
    inputSchema: z.object({
      game,
      query: z.string().min(1).describe('Text to look for in table/row/field titles, ids or the path.'),
      limit: z.number().int().min(1).max(100).default(20).describe('Fields to return.'),
      cellsPerField: z.number().int().min(1).max(500).default(10).describe('Matching cells to list per field; "cells" counts them all.'),
    }),
    annotations: READ_ONLY,
  },
  ({ game: requested, query, limit, cellsPerField }) => guarded(async () => {
    const values = await readyValues(resolveGame(requested));
    const idx = buildIndex(values);
    const pins = new Set(values.pins);
    const groups = new Map<string, { field: string; table: string; title: string; writes: unknown; transform: string | null; cells: number; paths: unknown[] }>();
    let total = 0;
    for (const c of cells(values)) {
      if (!c.field.numeric || !valueMatches(query, c)) continue;
      total++;
      const key = fieldKey(c.path);
      let g = groups.get(key);
      if (!g) {
        const t = values.transforms[key];
        const p = pathParts(idx, c.path);
        g = { field: key, table: p.tableTitle, title: p.fieldTitle, writes: c.field.writes, transform: t ? (t.script ? 'script' : 'multiplier') : null, cells: 0, paths: [] };
        groups.set(key, g);
      }
      if (++g.cells <= cellsPerField)
        g.paths.push({ path: c.path, row: pathParts(idx, c.path).rowLabel, value: c.value, lock: values.locks[c.path] ?? null, pinned: pins.has(c.path) });
    }
    const fields = [...groups.values()];
    return ok({ cells: total, fieldCount: fields.length, fields: fields.slice(0, limit) });
  }),
);

server.registerTool(
  'inspect_field',
  {
    description:
      `${SCOPE} One field's full state: type, range, every row's value with its lock and pin, the transform (multiplier or script, ` +
      'its excluded sources, whether a script acts on direct sets, whether it applies to no source, script errors), ' +
      'the game\'s write sources with counts, and the mod\'s script engine and data file errors. Read it before changing the field.',
    inputSchema: z.object({
      game,
      field: fieldArg,
      maxRows: z.number().int().min(1).max(2000).default(200).describe('Rows to list; "rowCount" counts them all.'),
    }),
    annotations: READ_ONLY,
  },
  ({ game: requested, field, maxRows }) => guarded(async () => {
    const g = resolveGame(requested);
    const values = await readyValues(g);
    const idx = buildIndex(values);
    const { table, field: f } = knownField(idx, field);
    const [sources, state] = await Promise.all([callGame<Sources>(g, 'sources', { field }), callGame<GameState>(g, 'state')]);
    const t = values.transforms[field];
    const rows = table.rows.filter(r => r.cells[f.id] !== undefined);
    const paths = new Set(rows.map(r => cellPath(table.id, f.id, r.id)));
    const excluded = new Set(t?.excluded);
    return ok({
      field,
      table: pathParts(idx, cellPath(table.id, f.id, '')).tableTitle,
      title: fieldTitle(idx, field),
      type: f.type,
      min: f.min,
      max: f.max,
      numeric: f.numeric,
      writes: f.writes,
      rowCount: rows.length,
      rows: rows.slice(0, maxRows).map(r => {
        const path = cellPath(table.id, f.id, r.id);
        return { path, row: pathParts(idx, path).rowLabel, value: r.cells[f.id], lock: values.locks[path] ?? null, pinned: values.pins.includes(path) };
      }),
      transform: transformView(t),
      locks: Object.entries(values.locks).filter(([p]) => paths.has(p)).map(([path, value]) => ({ path, value })),
      pins: values.pins.filter(p => paths.has(p)),
      writeSources: {
        indexed: sources.indexed,
        relative: sources.relative.map(r => {
          const d = describeSource(idx, r.key);
          return { key: r.key, text: sourceText(d), description: d, count: r.count, excluded: excluded.has(r.key) };
        }),
        directSetsAndRecomputes: sources.absolute,
      },
      scriptEngineError: state.scriptEngineError,
      newerDataFiles: state.newerDataFiles,
    });
  }),
);

server.registerTool(
  'field_sources',
  {
    description:
      `${SCOPE} Shows what the game's formulas add to or subtract from a field, with counts, plus how many writes set it outright.`,
    inputSchema: z.object({ game, field: fieldArg }),
    annotations: READ_ONLY,
  },
  ({ game: requested, field }) => guarded(async () => {
    const g = resolveGame(requested);
    const idx = buildIndex(await readyValues(g));
    knownField(idx, field);
    const s = await callGame<Sources>(g, 'sources', { field });
    return ok({
      field,
      title: fieldTitle(idx, field),
      indexed: s.indexed,
      relative: s.relative.map(r => {
        const d = describeSource(idx, r.key);
        return { key: r.key, source: sourceText(d), description: d, count: r.count };
      }),
      absolute: s.absolute,
    });
  }),
);

server.registerTool(
  'set_transform',
  {
    description:
      `${SCOPE} Sets the field's one transform, for every row. Partial: anything omitted keeps the field's saved state. ` +
      'effect "multiplier" scales the game\'s "self ± …" changes (inc for gains, dec for losses; null leaves that direction alone); ' +
      'effect "script" writes the value of a C# expression (variables old, next, delta, source, row; field("<field>"), get("db.<table>.<field>.<row>"), Math.*), ' +
      'compiled by the mod, which rejects one that does not compile; effect "none" removes the transform and takes no other argument. ' +
      'excluded lists relative source keys (from inspect_field) the transform skips. directSets (script only) runs the script also on direct sets and recomputes; ' +
      'a new script starts without them. Returns the saved transform.',
    inputSchema: z.object({
      game,
      field: fieldArg,
      effect: z.enum(['multiplier', 'script', 'none']).optional().describe('Omitted: the saved effect, or the one inc/dec/script implies.'),
      inc: z.number().nullable().optional().describe('Multiplier for increases; null = leave increases alone.'),
      dec: z.number().nullable().optional().describe('Multiplier for decreases; null = leave decreases alone.'),
      script: z.string().optional().describe('C# expression; its value is written.'),
      excluded: z.array(z.string()).optional().describe('Every relative source key to skip; replaces the saved list.'),
      directSets: z.boolean().optional().describe('Script only: also run on direct sets and recomputes.'),
    }),
    annotations: { ...WRITE, idempotentHint: true },
  },
  ({ game: requested, field, effect, inc, dec, script, excluded, directSets }) => guarded(async () => {
    const g = resolveGame(requested);
    const values = await readyValues(g);
    knownField(buildIndex(values), field);
    const saved = values.transforms[field] ?? null;
    if (effect === 'none') {
      if ([inc, dec, script, excluded, directSets].some(x => x !== undefined)) return fail('effect "none" removes the transform; pass no other setting with it.');
      await callGame(g, 'transform', { field } satisfies TransformArgs);
      return ok({ field, transform: null });
    }
    const multiplierGiven = inc !== undefined || dec !== undefined;
    if (multiplierGiven && script !== undefined) return fail('Give inc/dec (multiplier) or script, not both.');
    const kind = effect ?? (script !== undefined ? 'script' : multiplierGiven ? 'multiplier' : saved ? (saved.script ? 'script' : 'multiplier') : null);
    if (!kind) return fail('The field has no transform: give effect "multiplier" with inc/dec, or effect "script" with script.');
    if (kind === 'multiplier' && script !== undefined) return fail('script goes with effect "script".');
    if (kind === 'script' && multiplierGiven) return fail('inc/dec go with effect "multiplier".');
    if (kind === 'multiplier' && directSets !== undefined) return fail('directSets is for scripts: a multiplier never acts on direct sets or recomputes.');

    let edit: TransformEdit;
    if (kind === 'multiplier') {
      const m = saved?.multiplier;
      edit = { effect: 'multiplier', inc: inc !== undefined ? inc : m?.inc ?? null, dec: dec !== undefined ? dec : m?.dec ?? null };
      if (edit.inc === null && edit.dec === null) return fail('A multiplier needs inc or dec; to remove the transform pass effect "none".');
    } else {
      const source = (script ?? saved?.script?.source ?? '').trim();
      if (!source) return fail('A script needs source text; to remove the transform pass effect "none".');
      edit = { effect: 'script', source };
    }

    const sources = await callGame<Sources>(g, 'sources', { field });
    const next = startingExcluded(saved);
    if (excluded !== undefined) {
      const known = new Set(sources.relative.map(r => r.key));
      const unknown = excluded.filter(k => !known.has(k));
      if (unknown.length)
        return fail(`Unknown source keys: ${unknown.join(', ')}. The field's relative sources are: ${[...known].join(', ') || 'none'}` +
          (unknown.includes(ABSOLUTE_SOURCE) ? '. Use directSets for direct sets and recomputes.' : '.'));
      for (const k of [...next]) if (k !== ABSOLUTE_SOURCE) next.delete(k);
      for (const k of excluded) next.add(k);
    }
    if (directSets !== undefined) {
      if (directSets) next.delete(ABSOLUTE_SOURCE);
      else next.add(ABSOLUTE_SOURCE);
    }
    const reply = await callGame<{ transforms: Record<string, Transform> }>(g, 'transform', transformArgs(field, edit, next, sources, saved));
    return ok({ field, transform: transformView(reply.transforms[field]) });
  }),
);

server.registerTool(
  'set_value',
  {
    description:
      `${SCOPE} Writes one numeric cell now, as the app's panel does; the game may change it again on its next write (use set_lock to hold it). ` +
      'Integer fields take whole numbers only; the game clamps to the field\'s min/max. A locked cell\'s lock moves to the new value. Returns the old and new value.',
    inputSchema: z.object({
      game,
      path: pathArg,
      value: z.union([z.number(), z.string()]).describe('The new value, a number (a numeric string is accepted).'),
    }),
    annotations: { ...WRITE, idempotentHint: true },
  },
  ({ game: requested, path, value }) => guarded(async () => {
    const g = resolveGame(requested);
    const old = knownCell(await readyValues(g), path);
    const reply = await callGame<{ value: string; locks: Record<string, string> }>(g, 'set', { path, value: String(value), client: 'mcp' } satisfies SetArgs);
    return ok({ path, old, new: reply.value, lock: reply.locks[path] ?? null });
  }),
);

server.registerTool(
  'set_lock',
  {
    description:
      `${SCOPE} Locks or unlocks one numeric cell. A locked cell is put back to its lock value on every game write. ` +
      'Without value it locks at the current value; with value it locks, then sets the cell (and so the lock) to that value.',
    inputSchema: z.object({
      game,
      path: pathArg,
      on: z.boolean(),
      value: z.union([z.number(), z.string()]).optional().describe('Lock at this value (on only).'),
    }),
    annotations: { ...WRITE, idempotentHint: true },
  },
  ({ game: requested, path, on, value }) => guarded(async () => {
    const g = resolveGame(requested);
    if (!on && value !== undefined) return fail('value goes with on: true.');
    const old = knownCell(await readyValues(g), path);
    const locked = await callGame<{ locks: Record<string, string> }>(g, 'lock', { path, on });
    if (value === undefined) return ok({ path, value: old, lock: locked.locks[path] ?? null });
    try {
      const reply = await callGame<{ value: string; locks: Record<string, string> }>(g, 'set', { path, value: String(value), client: 'mcp' } satisfies SetArgs);
      return ok({ path, old, new: reply.value, lock: reply.locks[path] ?? null });
    } catch (e) {
      if (e instanceof GameError) return fail(`The cell is locked at its current value ${locked.locks[path]}, but setting ${value} failed: ${e.message}`);
      throw e;
    }
  }),
);

server.registerTool(
  'pin',
  {
    description: `${SCOPE} Pins or unpins a cell, for the app's pinned list. Pinning needs an existing cell; unpinning takes any path, also one whose cell is gone.`,
    inputSchema: z.object({ game, path: pathArg, on: z.boolean() }),
    annotations: { ...WRITE, idempotentHint: true },
  },
  ({ game: requested, path, on }) => guarded(async () => {
    const reply = await callGame<{ pins: string[] }>(resolveGame(requested), 'pin', { path, on } satisfies PinArgs);
    return ok({ pins: reply.pins });
  }),
);

server.registerTool(
  'write_log',
  {
    description: `${SCOPE} Recent writes to db cells, newest first, with titles, old → new value (→ final, when a transform rewrote it) and the source.`,
    inputSchema: z.object({
      game,
      since: z.number().int().min(0).default(0).describe('Only entries after this seq; pass the previous reply\'s "last" to get new ones.'),
      filter: z.string().default('').describe('Case-insensitive text matched against titles, path and source.'),
      limit: z.number().int().min(1).max(200).default(50),
    }),
    annotations: READ_ONLY,
  },
  ({ game: requested, since, filter, limit }) => guarded(async () => {
    const g = resolveGame(requested);
    const log = await callGame<LogReply>(g, 'log', { since });
    const values = await callGame<Values>(g, 'values');
    const idx = buildIndex(values.ready ? values : null);
    const matched = log.entries.flatMap(e => {
      const p = pathParts(idx, e.path);
      const source = sourceText(describeLogSource(idx, e));
      return logMatches(filter, p, e.path, source) ? [{ e, p, source }] : [];
    });
    return ok({
      last: log.last,
      matched: matched.length,
      entries: matched.slice(0, limit).map(({ e, p, source }) => ({
        seq: e.seq, time: e.time, path: e.path, table: p.tableTitle, row: p.rowLabel, field: p.fieldTitle,
        old: cut(e.old), new: cut(e.new), final: cut(e.final), source, origin: e.origin, client: e.client,
      })),
    });
  }),
);

server.registerTool(
  'scan',
  {
    description:
      `${SCOPE} Cheat Engine-style narrowing over numeric cells to find which path holds a value. ` +
      'start (condition any, or eq with value), then let the user change the value in game and call next with a condition; clear ends it. ' +
      'Loading a save invalidates the scan. Hits are paged with offset and limit; "count" is the total.',
    inputSchema: z.object({
      game,
      mode: z.enum(['start', 'next', 'page', 'clear']).describe('page: another page of the latest hits, without scanning again.'),
      condition: z.string().optional()
        .describe(`start: ${START_CONDITIONS.join(' | ')} (default: eq when value is given, else any). next: ${NEXT_CONDITIONS.join(' | ')}.`),
      value: z.number().optional().describe('The x for eq, incBy and decBy.'),
      offset: z.number().int().min(0).default(0),
      limit: z.number().int().min(1).max(500).default(50),
    }),
    annotations: READ_ONLY,
  },
  ({ game: requested, mode, condition, value, offset, limit }) => guarded(async () => {
    const g = resolveGame(requested);
    if (mode === 'clear') {
      scans.delete(g);
      return ok({ cleared: true });
    }
    const values = await callGame<Values>(g, 'values');
    const current = scans.get(g);
    let hits: ScanHit[];
    if (mode === 'page') {
      if (!current) return fail(`no-scan: ${ERROR_TEXT['no-scan']}.`);
      hits = current.hits;
    } else {
      const x = value ?? null;
      const result = mode === 'start'
        ? scanStart(current?.session ?? null, values, condition ?? (x === null ? 'any' : 'eq'), x)
        : scanNext(current?.session ?? null, values, condition ?? '', x);
      if (!result.session) scans.delete(g);
      else if (result.hits) scans.set(g, { session: result.session, hits: result.hits });
      if (result.error) return fail(`${result.error}: ${ERROR_TEXT[result.error]}.` + (result.error === 'stale' ? ' The scan was cleared; start again.' : ''));
      hits = result.hits;
    }
    const idx = buildIndex(values.ready ? values : null);
    return ok({
      count: hits.length,
      offset,
      hits: hits.slice(offset, offset + limit).map(h => {
        const p = pathParts(idx, h.path);
        return { path: h.path, table: p.tableTitle, row: p.rowLabel, field: p.fieldTitle, previous: h.previous, current: h.current };
      }),
    });
  }),
);

await server.connect(new StdioServerTransport());
