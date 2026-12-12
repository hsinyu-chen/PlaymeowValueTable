import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import type { LogReply, ReadyValues, Sources, Values } from '../../shared/api';
import { NEXT_CONDITIONS, START_CONDITIONS, type ScanSession, scanNext, scanStart } from '../../shared/scan';
import {
  buildIndex, cells, describeLogSource, describeSource, fieldKey, fieldTitle, logMatches, pathParts, valueMatches,
} from '../../shared/values';
import { GameError, callGame, listGames } from './pipe';
import { ERROR_TEXT, sourceText } from './texts';

const SCAN_HITS = 50;
const LOG_TEXT_MAX = 120;

const SCOPE = 'Only for Playmeow-engine games running the PlaymeowValueTable BepInEx mod.';

const server = new McpServer(
  { name: 'playmeow', version: '0.1.0' },
  {
    instructions:
      `${SCOPE} Use these read-only tools only when the user asks to inspect or locate in-game values of such a game: ` +
      'which db path holds a value, what writes a field, or what was written recently. Do not use them for anything else.',
  },
);

const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;
/** Scan sessions by game id; each client owns its own, so this process keeps them. */
const scans = new Map<string, ScanSession>();
const game = z.string().optional().describe('Game id from list_games. Optional when exactly one game is running.');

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
  if (!v.ready) throw new GameError(`The game has no save loaded (${ERROR_TEXT['not-ready']}).`);
  return v;
}

const cut = (s: string | null) => (s !== null && s.length > LOG_TEXT_MAX ? s.slice(0, LOG_TEXT_MAX) + '…' : s);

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
      `${SCOPE} Searches numeric db cells by table, row or field title/id or path (case-insensitive). ` +
      'Returns the path db.<table>.<field>.<row>, titles, current value, how the game writes the field, ' +
      'and whether the field has a multiplier or a script and whether the cell is locked.',
    inputSchema: z.object({
      game,
      query: z.string().min(1).describe('Text to look for in table/row/field titles, ids or the path.'),
      limit: z.number().int().min(1).max(100).default(20),
    }),
    annotations: READ_ONLY,
  },
  ({ game: requested, query, limit }) => guarded(async () => {
    const values = await readyValues(resolveGame(requested));
    const idx = buildIndex(values);
    const rows = [];
    let total = 0;
    for (const c of cells(values)) {
      if (!c.field.numeric || !valueMatches(query, c)) continue;
      if (++total > limit) continue;
      const p = pathParts(idx, c.path), t = values.transforms[fieldKey(c.path)];
      rows.push({
        path: c.path,
        table: p.tableTitle,
        row: p.rowLabel,
        field: p.fieldTitle,
        value: c.value,
        writes: c.field.writes,
        multiplier: !!t?.multiplier,
        script: !!t?.script,
        lock: values.locks[c.path] !== undefined,
      });
    }
    return ok({ total, rows });
  }),
);

server.registerTool(
  'field_sources',
  {
    description:
      `${SCOPE} Shows what the game's formulas add to or subtract from a field, with counts, plus how many writes set it outright.`,
    inputSchema: z.object({
      game,
      field: z.string().describe('Field key "<table>.<field>", i.e. the middle of a path db.<table>.<field>.<row>.'),
    }),
    annotations: READ_ONLY,
  },
  ({ game: requested, field }) => guarded(async () => {
    const g = resolveGame(requested);
    const idx = buildIndex(await readyValues(g));
    const [table = '', name = ''] = field.split('.');
    if (field.split('.').length !== 2 || !idx[table]?.fields[name])
      return fail(`Unknown field key "${field}". Use find_values to get a path db.<table>.<field>.<row>; the key is "<table>.<field>".`);
    const s = await callGame<Sources>(g, 'sources', { field });
    return ok({
      field,
      title: fieldTitle(idx, field),
      indexed: s.indexed,
      relative: s.relative.map(r => ({ key: r.key, source: sourceText(describeSource(idx, r.key)), count: r.count })),
      absolute: s.absolute,
    });
  }),
);

server.registerTool(
  'write_log',
  {
    description: `${SCOPE} Recent writes to db cells, newest first, with titles, old → new value and the formula source.`,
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
        old: cut(e.old), new: cut(e.new), final: cut(e.final), source,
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
      'Loading a save invalidates the scan.',
    inputSchema: z.object({
      game,
      mode: z.enum(['start', 'next', 'clear']),
      condition: z.string().optional()
        .describe(`start: ${START_CONDITIONS.join(' | ')} (default: eq when value is given, else any). next: ${NEXT_CONDITIONS.join(' | ')}.`),
      value: z.number().optional().describe('The x for eq, incBy and decBy.'),
    }),
    annotations: READ_ONLY,
  },
  ({ game: requested, mode, condition, value }) => guarded(async () => {
    const g = resolveGame(requested);
    if (mode === 'clear') {
      scans.delete(g);
      return ok({ cleared: true });
    }
    const values = await callGame<Values>(g, 'values');
    const x = value ?? null;
    const result = mode === 'start'
      ? scanStart(scans.get(g) ?? null, values, condition ?? (x === null ? 'any' : 'eq'), x)
      : scanNext(scans.get(g) ?? null, values, condition ?? '', x);
    if (result.session) scans.set(g, result.session);
    else scans.delete(g);
    if (result.error) return fail(`${result.error}: ${ERROR_TEXT[result.error]}` + (result.error === 'stale' ? ' The scan was cleared; start again.' : ''));
    const idx = buildIndex(values.ready ? values : null);
    return ok({
      count: result.hits.length,
      hits: result.hits.slice(0, SCAN_HITS).map(h => {
        const p = pathParts(idx, h.path);
        return { path: h.path, table: p.tableTitle, row: p.rowLabel, field: p.fieldTitle, previous: h.previous, current: h.current };
      }),
    });
  }),
);

await server.connect(new StdioServerTransport());
