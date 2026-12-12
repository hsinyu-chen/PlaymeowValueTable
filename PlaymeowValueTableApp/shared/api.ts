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

export interface Rule {
  inc: number | null;
  dec: number | null;
  excluded: string[];
}

export interface ReadyValues {
  ready: true;
  epoch: number;
  tables: Table[];
  rules: Record<string, Rule>;
  locks: Record<string, string>;
}

export type Values = { ready: false } | ReadyValues;

export interface GameState {
  game: string | null;
  ready: boolean;
  epoch: number;
  names: boolean;
  namesError: string | null;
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

export interface Reply<T> {
  status: number;
  body: T | { error: string };
}
