// Shapes of the PlaymeowValueTable mod's pipe API (see Api.cs in the mod).

/** Reply of the `hello` op; its keys and their types never change (the mod's NOTES.md, "Protocol version"). */
export interface Hello {
  /** The mod's protocol version. */
  api: number;
  /** The oldest client protocol version the mod still serves. */
  minClient: number;
  /** The mod's release version. */
  version: string;
}

export type WriteShape = 'relative' | 'mixed' | 'absolute' | 'none' | null;

export interface Field {
  id: string;
  title: string | null;
  type: string | null;
  min: string | null;
  max: string | null;
  numeric: boolean;
  writes: WriteShape;
  /** The game's own title when the client shows a translation in its place (translateValues); never sent by the mod. */
  original?: string | null;
}

export interface Row {
  id: string;
  label: string | null;
  cells: Record<string, string>;
  /** The game's own label when the client shows a translation in its place (translateValues); never sent by the mod. */
  original?: string | null;
}

export interface Table {
  id: string;
  title: string | null;
  fields: Field[];
  rows: Row[];
  /** The game's own title when the client shows a translation in its place (translateValues); never sent by the mod. */
  original?: string | null;
}

/** Scales the change of "self ± …" writes; null leaves that direction untouched. */
export interface Multiplier {
  inc: number | null;
  dec: number | null;
}

export interface Script {
  source: string;
  /** Why the script does not run (engine unavailable, no longer compiles); null when it runs. */
  inactive: string | null;
  /** Failed runs since the script was saved or loaded; each kept the game's value. */
  errors: number;
  lastError: string | null;
}

interface TransformBase {
  /** Source keys the effect skips; "absolute" is one of them only for scripts. */
  excluded: string[];
  /** A disabled transform keeps its settings and acts as if it were absent. */
  enabled: boolean;
  /** The transform acts on none of the field's indexed write sources (all excluded, out of the effect's reach, or the script is inactive); false when the game JSON was not indexed. Whether or not it is enabled. */
  appliesToNone: boolean;
}

export type MultiplierTransform = TransformBase & { multiplier: Multiplier; script: null };
export type ScriptTransform = TransformBase & { multiplier: null; script: Script };
/** A field's or a cell's one effect behind one source filter. */
export type Transform = MultiplierTransform | ScriptTransform;

/**
 * What a transform belongs to: a field "<table>.<field>" (field transform, every row) or one cell "db.<table>.<field>.<row>"
 * (cell transform, which replaces its field's for that cell).
 */
export type TransformTarget = { field: string; cell?: never } | { cell: string; field?: never };

/**
 * Args of the `transform` op: exactly one target. One effect sets its transform (both is a bad-request), keeping its enabled
 * state; none, an empty multiplier or a blank script removes it. Setting needs the numeric field or the cell; removing takes
 * any well-formed key, also one whose field or cell is gone.
 */
export type TransformArgs = TransformTarget & {
  excluded?: string[];
  multiplier?: Multiplier;
  script?: string;
};

/**
 * Args of the `enable` op: switches the target's saved transform on or off and nothing else; any well-formed key, also one
 * whose field or cell is gone. A key without a saved transform is a bad-request. Replies with the saved transforms.
 */
export type EnableArgs = TransformTarget & { enabled: boolean };

/** The saved transforms, in `values` and as the `transform` reply: field transforms by field key, cell transforms by cell path. */
export interface Transforms {
  transforms: Record<string, Transform>;
  cellTransforms: Record<string, Transform>;
}

/** Args of the `set` op; `client` is who sends it and shows in the write log. */
export interface SetArgs {
  path: string;
  value: string;
  client: Client;
}

export type Client = 'app' | 'mcp';

/** Args of the `titles` op: merges a batch; a null or blank translation deletes. Requests over 64 KB are dropped, so split with titleBatches. */
export interface TitlesArgs {
  entries: Record<string, string | null>;
}

/** Args of the `pin` op: idempotent; pinning needs an existing cell of any type, unpinning takes any path. */
export interface PinArgs {
  path: string;
  on: boolean;
}

/** Args of the `lock` op: locking needs an existing numeric cell, unlocking takes any cell path. */
export interface LockArgs {
  path: string;
  on: boolean;
}

export interface ReadyValues extends Transforms {
  ready: true;
  epoch: number;
  revision: number;
  tables: Table[];
  locks: Record<string, string>;
  /** Pinned cell paths in pin order; a pin may name a cell that no longer exists. */
  pins: string[];
  /** Title translations: the game's original table/field title or row label, verbatim → its translation. */
  titles: Record<string, string>;
}

export type Values = { ready: false } | ReadyValues;

export interface GameState {
  game: string | null;
  ready: boolean;
  epoch: number;
  /** Bumped by every saved change to transforms, locks, pins or titles, from any client; a script's run errors do not bump it. */
  revision: number;
  names: boolean;
  namesError: string | null;
  /** Set once the script engine failed to load; scripts are inactive until the game restarts. */
  scriptEngineError: string | null;
  /** Data files a newer version of the mod wrote: nothing was loaded from them and every change to them fails with data-file-newer. */
  newerDataFiles: NewerDataFile[];
  logSeq: number;
  engine: EngineState;
}

/** Whether the mod supports the game's engine. When it does not, the mod patched nothing and every op but hello and state fails with engine-unsupported. */
export interface EngineState {
  supported: boolean;
  /** The engine family: the name of the assembly that holds the engine's types; null when none was found. */
  family: string | null;
  /** Why the engine is not supported, in English; null when it is. */
  reason: string | null;
  /** Game methods the mod needs and the game lacks. */
  missing: string[];
}

export interface NewerDataFile {
  /** File name in the game's BepInEx\config. */
  file: string;
  version: number;
}

export interface LogEntry {
  seq: number;
  time: string;
  path: string;
  old: string | null;
  new: string | null;
  final: string | null;
  source: string | null;
  /** "game", "rule" (a transform's rewrite) or "ui" (a `set`). */
  origin: string | null;
  /** Who sent a `set`; null for every other origin. */
  client: Client | null;
}

export interface LogReply {
  last: number;
  entries: LogEntry[];
}

export interface RelativeSource {
  key: string;
  op: string;
  refs: string[];
  count: number;
}

export interface Sources {
  indexed: boolean;
  relative: RelativeSource[];
  absolute: number;
}

export interface ErrorBody {
  error: string;
  /** Details from the mod, e.g. a script's compile error with its position. */
  message?: string;
}

export interface Reply<T> {
  status: number;
  body: T | ErrorBody;
}
