// Shapes of the PlaymeowValueTable mod's pipe API (see Api.cs in the mod).

export type WriteShape = 'relative' | 'mixed' | 'absolute' | 'none' | null;

export interface Field {
  id: string;
  title: string | null;
  type: string | null;
  min: string | null;
  max: string | null;
  numeric: boolean;
  writes: WriteShape;
}

export interface Row {
  id: string;
  label: string | null;
  cells: Record<string, string>;
}

export interface Table {
  id: string;
  title: string | null;
  fields: Field[];
  rows: Row[];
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
  /** The transform acts on none of the field's indexed write sources (all excluded, out of the effect's reach, or the script is inactive); false when the game JSON was not indexed. */
  appliesToNone: boolean;
}

export type MultiplierTransform = TransformBase & { multiplier: Multiplier; script: null };
export type ScriptTransform = TransformBase & { multiplier: null; script: Script };
/** A field's one effect behind one source filter. */
export type Transform = MultiplierTransform | ScriptTransform;

/** Args of the `transform` op: one effect sets the field's transform (both is a bad-request); none, an empty multiplier or a blank script removes it. */
export interface TransformArgs {
  field: string;
  excluded?: string[];
  multiplier?: Multiplier;
  script?: string;
}

export interface ReadyValues {
  ready: true;
  epoch: number;
  revision: number;
  tables: Table[];
  transforms: Record<string, Transform>;
  locks: Record<string, string>;
}

export type Values = { ready: false } | ReadyValues;

export interface GameState {
  game: string | null;
  ready: boolean;
  epoch: number;
  /** Bumped by every saved transform or lock change, from any client; a script's run errors do not bump it. */
  revision: number;
  names: boolean;
  namesError: string | null;
  /** Set once the script engine failed to load; scripts are inactive until the game restarts. */
  scriptEngineError: string | null;
  logSeq: number;
}

export interface LogEntry {
  seq: number;
  time: string;
  path: string;
  old: string | null;
  new: string | null;
  final: string | null;
  source: string | null;
  origin: string | null;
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
