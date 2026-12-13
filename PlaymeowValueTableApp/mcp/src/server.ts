import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import type {
  EnableArgs, GameState, LockArgs, LogReply, PinArgs, ReadyValues, SetArgs, Sources, TitlesArgs, Transform, TransformArgs, TransformTarget,
  Transforms, Values,
} from '../../shared/api';
import { CLIENT_VERSION } from '../../shared/compat';
import { NEXT_CONDITIONS, START_CONDITIONS, type ScanHit, type ScanSession, scanNext, scanStart } from '../../shared/scan';
import {
  TITLE_FILE_FORMAT, TITLE_FILE_VERSION, buildTitleFile, gameTitles, parseTitleFile, titleBatches, translateValues,
} from '../../shared/titles';
import {
  ABSOLUTE_SOURCE, type PathParts, type TransformEdit, type ValueIndex, buildIndex, cellPath, cells, describeLogSource, describeSource,
  fieldKey, governingTransform, logMatches, pathParts, savedTransform, startingExcluded, targetField, transformArgs, transformState, valueMatches,
} from '../../shared/values';
import { GameError, callGame, knownCompatibility, listGames } from './pipe';
import { ERROR_TEXT, sourceText, titleFileErrorText } from './texts';

const LOG_TEXT_MAX = 120;

const SCOPE = 'Only for Playmeow-engine games running the PlaymeowValueTable BepInEx mod.';

const server = new McpServer(
  { name: 'playmeow', version: CLIENT_VERSION },
  {
    instructions: [
      `${SCOPE} Use these tools only when the user asks to inspect or change in-game values of such a game; not for anything else.`,
      'They read values, write sources and the write log, and they change things: set or lock a cell, pin it, or put a multiplier or a script on a field or a cell. ' +
        'A field transform applies to every row of its field; a cell transform applies to one cell and replaces its field\'s there while enabled. Both persist for that game install, as do locks and pins.',
      'For a request like "make money come in 10x faster":',
      '1. find_values with the field\'s title in the game\'s own language (titles come from the game data, e.g. 金錢 for money in a Chinese game). Results are grouped by field.',
      '2. inspect_field on the field before changing anything: its values, its current transform, locks, pins and write sources.',
      '3. Check the write sources. A multiplier acts only on the game\'s "self ± …" writes (the relative sources): with inc 10, every gain is 10 times larger. ' +
        'If the field has no relative sources (it is only ever set outright or recomputed), a multiplier does nothing: use set_value or set_lock instead. ' +
        'Exclude relative sources that should not scale.',
      '4. Use a script (a C# expression whose value is written) for anything else, e.g. a floor, or acting on direct sets and recomputes.',
      'To change one row only (e.g. one character\'s affection), give set_transform the cell instead of the field.',
      'Tell the user what you changed and how to undo it: set_transform with enabled false switches a transform off and keeps it (enabled true brings it back), ' +
        'effect "none" deletes it; set_lock off; pin off. Values written by set_value reach the save within seconds.',
      'Table, field and row titles are the game\'s own, in its language. Users may have translated them: tools then show "<translation> (<original>)", and searches match either. ' +
        'To translate the value table\'s names (e.g. "translate this game\'s value table into English"), use export_names, then import_names.',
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
/** Which transform acts on a cell's writes: its own cell transform, its field's, or none. */
const governedBy = (values: Transforms, path: string) => {
  const g = governingTransform(values, path);
  return g ? (g.target.cell !== undefined ? 'cell' : 'field') : null;
};
const CELL_PATH = /^db\.[^.]+\.[^.]+\.[^.]+$/;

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

/** The cell's current value, or null when the path names no cell. */
function cellValue(values: ReadyValues, path: string): string | null {
  const [db, table = '', field = '', row = '', ...rest] = path.split('.');
  const idx = buildIndex(values);
  const t = db === 'db' && !rest.length && Object.hasOwn(idx, table) ? idx[table] : undefined;
  const r = t && Object.hasOwn(t.rows, row) ? t.rows[row] : undefined;
  return r && Object.hasOwn(r.cells, field) ? r.cells[field] : null;
}

/**
 * The mod answers a removal (effect none, unlock, unpin) of something that is not there as a success, so a typo'd key would
 * read as removed: the note for the result when values loaded before the call show nothing to remove, else nothing.
 */
function nothingRemoved(before: Values, had: (values: ReadyValues) => boolean, what: string): { note?: string } {
  return before.ready && !had(before) ? { note: `This ${what}, so nothing was removed. Check the key with find_values or inspect_field.` } : {};
}

/** The cell's current value, or an error when the path names no cell. */
function knownCell(values: ReadyValues, path: string): string {
  const value = cellValue(values, path);
  if (value === null) throw new GameError(`No cell "${path}". Use find_values or inspect_field to get a path db.<table>.<field>.<row>.`);
  return value;
}

/** A title with the game's own text alongside when it is translated: "Money (金錢)". */
const named = (title: string, original: string | null) => (original === null ? title : `${title} (${original})`);
/** The table, field and row of a path as tools show them. */
const titlesOf = (p: PathParts) => ({ table: named(p.tableTitle, p.tableOriginal), row: named(p.rowLabel, p.rowOriginal), field: named(p.fieldTitle, p.fieldOriginal) });
/** "<table>.<field>" as tools show it, with the original pair alongside when either is translated. */
const fieldNamed = (p: PathParts) => named(`${p.tableTitle}.${p.fieldTitle}`,
  p.tableOriginal === null && p.fieldOriginal === null ? null : `${p.tableOriginal ?? p.tableTitle}.${p.fieldOriginal ?? p.fieldTitle}`);

const cut = (s: string | null) => (s !== null && s.length > LOG_TEXT_MAX ? s.slice(0, LOG_TEXT_MAX) + '…' : s);

/** A transform as tools show it: the effect, its filter, whether it is enabled, and whether it acts on direct sets / recomputes. */
function transformView(t: Transform | null | undefined) {
  if (!t) return null;
  const base = {
    enabled: t.enabled,
    excluded: t.excluded.filter(k => k !== ABSOLUTE_SOURCE),
    appliesToNone: t.appliesToNone,
  };
  return t.script
    ? { effect: 'script' as const, script: t.script.source, status: transformState(t), inactive: t.script.inactive, errors: t.script.errors,
        lastError: t.script.lastError, directSets: !t.excluded.includes(ABSOLUTE_SOURCE), ...base }
    : { effect: 'multiplier' as const, inc: t.multiplier.inc, dec: t.multiplier.dec, ...base };
}

server.registerTool(
  'list_games',
  {
    description:
      `${SCOPE} Lists the running games: id "<ProcessName>-<pid>", and the mod's release version and whether it works with this server ` +
      'once a tool has talked to that game ("unchecked" until then; listing does not contact the games). ' +
      'Every other tool checks the mod first and fails with an explanation when it does not work with this server.',
    inputSchema: z.object({}),
    annotations: READ_ONLY,
  },
  async () => ok({
    games: listGames().map(id => {
      const c = knownCompatibility(id);
      return { id, modVersion: c?.mod?.version ?? null, compatibility: c === undefined ? 'unchecked' : c.ok ? 'compatible' : c.error };
    }),
  }),
);

server.registerTool(
  'find_values',
  {
    description:
      `${SCOPE} Searches numeric db cells by table, row or field title (translated or original) or id, or path (case-insensitive), and groups the matches by field. ` +
      'Each field lists its key "<table>.<field>", titles, how the game writes it, whether it has a field transform (multiplier or script) and whether that is enabled, ' +
      'and its matching cells (path db.<table>.<field>.<row>, row, value, lock, pin, and governedBy: whether its own cell transform, its field\'s or none acts on its writes; ' +
      'a disabled transform acts on none).',
    inputSchema: z.object({
      game,
      query: z.string().min(1).describe('Text to look for in table/row/field titles, ids or the path.'),
      limit: z.number().int().min(1).max(100).default(20).describe('Fields to return.'),
      cellsPerField: z.number().int().min(1).max(500).default(10).describe('Matching cells to list per field; "cells" counts them all.'),
    }),
    annotations: READ_ONLY,
  },
  ({ game: requested, query, limit, cellsPerField }) => guarded(async () => {
    const values = translateValues(await readyValues(resolveGame(requested)));
    const idx = buildIndex(values);
    const pins = new Set(values.pins);
    const groups = new Map<string, {
      field: string; table: string; title: string; writes: unknown; transform: string | null; transformEnabled: boolean | null; cells: number; paths: unknown[];
    }>();
    let total = 0;
    for (const c of cells(values)) {
      if (!c.field.numeric || !valueMatches(query, c)) continue;
      total++;
      const key = fieldKey(c.path);
      let g = groups.get(key);
      if (!g) {
        const t = savedTransform(values, { field: key });
        const p = titlesOf(pathParts(idx, c.path));
        g = {
          field: key, table: p.table, title: p.field, writes: c.field.writes, transform: t ? (t.script ? 'script' : 'multiplier') : null,
          transformEnabled: t ? t.enabled : null, cells: 0, paths: [],
        };
        groups.set(key, g);
      }
      if (++g.cells <= cellsPerField)
        g.paths.push({
          path: c.path, row: titlesOf(pathParts(idx, c.path)).row, value: c.value, lock: values.locks[c.path] ?? null, pinned: pins.has(c.path),
          governedBy: governedBy(values, c.path),
        });
    }
    const fields = [...groups.values()];
    return ok({ cells: total, fieldCount: fields.length, fields: fields.slice(0, limit) });
  }),
);

server.registerTool(
  'inspect_field',
  {
    description:
      `${SCOPE} One field's full state: type, range, every row's value with its lock, pin and governedBy (whether its own enabled cell transform, ` +
      'the field\'s enabled one or none acts on its writes), the field transform and every cell transform of the field (multiplier or script, ' +
      'whether it is enabled, its excluded sources, whether a script acts on direct sets, whether it applies to no source, script errors), ' +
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
    const idx = buildIndex(translateValues(values));
    const { table, field: f } = knownField(idx, field);
    const [sources, state] = await Promise.all([callGame<Sources>(g, 'sources', { field }), callGame<GameState>(g, 'state')]);
    const t = savedTransform(values, { field });
    const rows = table.rows.filter(r => r.cells[f.id] !== undefined);
    const paths = new Set(rows.map(r => cellPath(table.id, f.id, r.id)));
    const excluded = new Set(t?.excluded);
    return ok({
      field,
      table: titlesOf(pathParts(idx, cellPath(table.id, f.id, ''))).table,
      title: fieldNamed(pathParts(idx, cellPath(table.id, f.id, ''))),
      type: f.type,
      min: f.min,
      max: f.max,
      numeric: f.numeric,
      writes: f.writes,
      rowCount: rows.length,
      rows: rows.slice(0, maxRows).map(r => {
        const path = cellPath(table.id, f.id, r.id);
        return {
          path, row: titlesOf(pathParts(idx, path)).row, value: r.cells[f.id], lock: values.locks[path] ?? null, pinned: values.pins.includes(path),
          governedBy: governedBy(values, path),
        };
      }),
      transform: transformView(t),
      cellTransforms: Object.entries(values.cellTransforms).filter(([p]) => fieldKey(p) === field)
        .map(([path, ct]) => ({ path, row: titlesOf(pathParts(idx, path)).row, transform: transformView(ct) })),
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
    const idx = buildIndex(translateValues(await readyValues(g)));
    const { table, field: f } = knownField(idx, field);
    const s = await callGame<Sources>(g, 'sources', { field });
    return ok({
      field,
      title: fieldNamed(pathParts(idx, cellPath(table.id, f.id, ''))),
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
      `${SCOPE} Sets the transform of a field (field transform, every row) or of one cell (cell transform); pass field or cell, not both. ` +
      'A cell transform replaces its field\'s for that cell entirely: a source it excludes, or a script failure, keeps the game\'s value there. ' +
      'Partial: anything omitted keeps the target\'s own saved state; a new cell transform starts empty, not from its field\'s. ' +
      'effect "multiplier" scales the game\'s "self ± …" changes (inc for gains, dec for losses; null leaves that direction alone); ' +
      'effect "script" writes the value of a C# expression (variables old, next, delta, source, row; field("<field>"), get("db.<table>.<field>.<row>"), Math.*), ' +
      'compiled by the mod, which rejects one that does not compile; effect "none" deletes the target\'s transform and takes no other argument ' +
      '(also after its field or cell is gone; when the game data is ready, the result for a key without a transform carries a note that nothing was removed). ' +
      'excluded lists relative source keys (from inspect_field) the transform skips. directSets (script only) runs the script also on direct sets and recomputes; ' +
      'a new script starts without them. enabled false switches the transform off without deleting it: it then acts as if absent (a disabled cell transform ' +
      'leaves the cell to its field\'s transform), and enabled true switches it back on. enabled alone changes nothing else and works on any saved transform, ' +
      'also one whose field or cell is gone; with other settings it applies after them. Changing settings keeps the enabled state; a new transform starts enabled. ' +
      'Returns the saved transform.',
    inputSchema: z.object({
      game,
      field: fieldArg.optional(),
      cell: z.string().optional().describe('Cell path db.<table>.<field>.<row> (from find_values or inspect_field), for a transform on that cell only.'),
      effect: z.enum(['multiplier', 'script', 'none']).optional().describe('Omitted: the saved effect, or the one inc/dec/script implies.'),
      inc: z.number().nullable().optional().describe('Multiplier for increases; null = leave increases alone.'),
      dec: z.number().nullable().optional().describe('Multiplier for decreases; null = leave decreases alone.'),
      script: z.string().optional().describe('C# expression; its value is written.'),
      excluded: z.array(z.string()).optional().describe('Every relative source key (of the field) to skip; replaces the saved list.'),
      directSets: z.boolean().optional().describe('Script only: also run on direct sets and recomputes.'),
      enabled: z.boolean().optional().describe('false switches the transform off and keeps it; true switches it back on.'),
    }),
    annotations: { ...WRITE, idempotentHint: true },
  },
  ({ game: requested, field, cell, effect, inc, dec, script, excluded, directSets, enabled }) => guarded(async () => {
    if ((field === undefined) === (cell === undefined)) return fail('Pass field (every row) or cell (one cell), exactly one.');
    if (cell !== undefined && !CELL_PATH.test(cell)) return fail(`"${cell}" is not a cell path db.<table>.<field>.<row>.`);
    const target: TransformTarget = cell !== undefined ? { cell } : { field: field! };
    const g = resolveGame(requested);
    const settings = [effect, inc, dec, script, excluded, directSets];
    // Switching and deleting take any saved transform, also one whose field or cell is gone; the mod checks the key.
    const toggle = async (on: boolean) => {
      const reply = await callGame<Transforms>(g, 'enable', { ...target, enabled: on } satisfies EnableArgs);
      return ok({ ...target, transform: transformView(savedTransform(reply, target)) });
    };
    if (enabled !== undefined && settings.every(x => x === undefined)) return toggle(enabled);
    if (effect === 'none') {
      if ([...settings.slice(1), enabled].some(x => x !== undefined)) return fail('effect "none" deletes the transform; pass no other setting with it.');
      const before = await callGame<Values>(g, 'values');
      await callGame(g, 'transform', { ...target } satisfies TransformArgs);
      return ok({ ...target, transform: null, ...nothingRemoved(before, v => savedTransform(v, target) !== null, `${cell !== undefined ? 'cell' : 'field'} had no transform`) });
    }
    const values = await readyValues(g);
    knownField(buildIndex(values), targetField(target));
    if (cell !== undefined) knownCell(values, cell);
    const saved = savedTransform(values, target);
    const multiplierGiven = inc !== undefined || dec !== undefined;
    if (multiplierGiven && script !== undefined) return fail('Give inc/dec (multiplier) or script, not both.');
    const kind = effect ?? (script !== undefined ? 'script' : multiplierGiven ? 'multiplier' : saved ? (saved.script ? 'script' : 'multiplier') : null);
    if (!kind) return fail(`The ${cell !== undefined ? 'cell' : 'field'} has no transform of its own: give effect "multiplier" with inc/dec, or effect "script" with script.`);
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

    const sources = await callGame<Sources>(g, 'sources', { field: targetField(target) });
    if (!sources.indexed && (excluded !== undefined || directSets !== undefined))
      return fail('The game\'s data was not indexed, so the field\'s write sources are unknown and cannot be chosen: ' +
        'set the transform without excluded and directSets (it keeps its saved exclusions).');
    const next = startingExcluded(values, target);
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
    const reply = await callGame<Transforms>(g, 'transform', transformArgs(values, target, edit, next, sources));
    if (enabled === undefined) return ok({ ...target, transform: transformView(savedTransform(reply, target)) });
    try {
      return await toggle(enabled);
    } catch (e) {
      if (e instanceof GameError) return fail(`The transform was saved, but switching it ${enabled ? 'on' : 'off'} failed: ${e.message}`);
      throw e;
    }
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
      'Without value it locks at the current value; with value it locks, then sets the cell (and so the lock) to that value. ' +
      'Unlocking also works after the cell is gone; value is then null. Unlocking a cell that was not locked changes nothing, and once the game data is ready the result says so.',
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
    if (!on) {
      // Unlocking takes any cell path, also one whose cell is gone; the mod checks the path.
      const before = await callGame<Values>(g, 'values');
      const unlocked = await callGame<{ locks: Record<string, string> }>(g, 'lock', { path, on } satisfies LockArgs);
      return ok({ path, value: before.ready ? cellValue(before, path) : null, lock: unlocked.locks[path] ?? null, ...nothingRemoved(before, v => Object.hasOwn(v.locks, path), 'cell was not locked') });
    }
    const old = knownCell(await readyValues(g), path);
    const locked = await callGame<{ locks: Record<string, string> }>(g, 'lock', { path, on } satisfies LockArgs);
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
    description: `${SCOPE} Pins or unpins a cell, for the app's pinned list. Pinning needs an existing cell; unpinning takes any path, also one whose cell is gone. Unpinning a cell that was not pinned changes nothing, and once the game data is ready the result says so.`,
    inputSchema: z.object({ game, path: pathArg, on: z.boolean() }),
    annotations: { ...WRITE, idempotentHint: true },
  },
  ({ game: requested, path, on }) => guarded(async () => {
    const g = resolveGame(requested);
    const before = on ? null : await callGame<Values>(g, 'values');
    const reply = await callGame<{ pins: string[] }>(g, 'pin', { path, on } satisfies PinArgs);
    return ok({ pins: reply.pins, ...(before ? nothingRemoved(before, v => v.pins.includes(path), 'cell was not pinned') : {}) });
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
    const idx = buildIndex(values.ready ? translateValues(values) : null);
    const matched = log.entries.flatMap(e => {
      const p = pathParts(idx, e.path);
      const source = sourceText(describeLogSource(idx, e));
      return logMatches(filter, p, e.path, source) ? [{ e, p, source }] : [];
    });
    return ok({
      last: log.last,
      matched: matched.length,
      entries: matched.slice(0, limit).map(({ e, p, source }) => ({
        seq: e.seq, time: e.time, path: e.path, ...titlesOf(p),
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
    const idx = buildIndex(values.ready ? translateValues(values) : null);
    return ok({
      count: hits.length,
      offset,
      hits: hits.slice(offset, offset + limit).map(h => {
        return { path: h.path, ...titlesOf(pathParts(idx, h.path)), previous: h.previous, current: h.current };
      }),
    });
  }),
);

server.registerTool(
  'export_names',
  {
    description:
      `${SCOPE} Exports the value table names (table, field and row names, in the game's own language) as a value table translation file: ` +
      'document = {format, version, game, names: {"<original>": "<translation, or empty when untranslated>"}}, paged by offset/limit. ' +
      'To translate the value table (e.g. "translate this game\'s value table into English"): export with scope "untranslated", ' +
      'translate every value, keeping each key exactly as given (spaces and punctuation included), and pass the document or just its names to import_names. ' +
      'Imported names drop out of "untranslated", so after an import export again from offset 0; nextOffset is for reading ahead without importing. ' +
      '"total" counts this export\'s names; "translated" and "nameCount" count every value table name of the game, whatever the scope and numericOnly.',
    inputSchema: z.object({
      game,
      scope: z.enum(['untranslated', 'all']).default('untranslated').describe('"all" also lists translated names with their translation.'),
      numericOnly: z.boolean().default(true).describe('Only names of numeric fields and of the tables and rows that hold them; false adds text fields and template names.'),
      offset: z.number().int().min(0).default(0),
      limit: z.number().int().min(1).max(1000).default(300).describe('Names per page.'),
    }),
    annotations: READ_ONLY,
  },
  ({ game: requested, scope, numericOnly, offset, limit }) => guarded(async () => {
    const g = resolveGame(requested);
    const values = await readyValues(g);
    const state = await callGame<GameState>(g, 'state');
    const file = buildTitleFile(values, state.game ?? g, { scope, numericOnly });
    const entries = Object.entries(file.names);
    const all = gameTitles(values);
    return ok({
      total: entries.length,
      offset,
      nextOffset: offset + limit < entries.length ? offset + limit : null,
      translated: all.filter(t => Object.hasOwn(values.titles, t)).length,
      nameCount: all.length,
      document: { ...file, names: Object.fromEntries(entries.slice(offset, offset + limit)) },
    });
  }),
);

server.registerTool(
  'import_names',
  {
    description:
      `${SCOPE} Imports translations of the game's value table names: a value table translation file as export_names returns it in "document", or a plain {"<original>": "<translation>"} object as names. ` +
      'Keys must be the original names exactly as exported. An empty translation means untranslated and is skipped; only null deletes a stored translation. ' +
      'Names this game does not have are skipped, ' +
      'so another game\'s file is fine. Translations are stored in the game install\'s mod settings and shown by the app and these tools. ' +
      'Returns how many were applied, deleted, unchanged, not in this game and blank.',
    inputSchema: z.object({
      game,
      document: z.record(z.string(), z.unknown()).optional().describe(`A value table translation file {format: "${TITLE_FILE_FORMAT}", version, game, names}.`),
      names: z.record(z.string(), z.unknown()).optional().describe('Plain {"<original name>": "<translation>"}; empty is skipped, null deletes.'),
    }),
    annotations: { ...WRITE, idempotentHint: true },
  },
  ({ game: requested, document, names }) => guarded(async () => {
    if ((document === undefined) === (names === undefined)) return fail('Pass either document or names.');
    const g = resolveGame(requested);
    const values = await readyValues(g);
    const plan = parseTitleFile(document ?? { format: TITLE_FILE_FORMAT, version: TITLE_FILE_VERSION, names }, values);
    if ('error' in plan) return fail(titleFileErrorText(plan));
    const batches = titleBatches(plan.entries);
    for (const [i, entries] of batches.entries()) {
      try {
        await callGame(g, 'titles', { entries } satisfies TitlesArgs);
      } catch (e) {
        if (e instanceof GameError) return fail(`Batch ${i + 1} of ${batches.length} failed: ${e.message} The batches before it were applied; importing the same input again is safe.`);
        throw e;
      }
    }
    return ok({ applied: plan.apply, deleted: plan.deletions, unchanged: plan.unchanged, notInGame: plan.notInGame, blank: plan.blank, batches: batches.length });
  }),
);

await server.connect(new StdioServerTransport());
