import type {
  Client, Field, LogEntry, MultiplierTransform, ReadyValues, Row, ScriptTransform, Sources, Table, Transform, TransformArgs, WriteShape,
} from './api';

export const ID_FIELD = 'id';
/** Source key of every write that is not "self ± …" (FormulaClassifier.AbsoluteSource in the mod). */
export const ABSOLUTE_SOURCE = 'absolute';
/** Log source of a game write outside any bind job. */
const OTHER_SOURCE = 'other';

export type Shape = Exclude<WriteShape, null>;

export interface FieldFilters {
  onlyNumeric: boolean;
  hiddenShapes: ReadonlySet<Shape>;
}

/** A table with the fields that show under the current filters. */
export interface VisibleTable {
  table: Table;
  fields: Field[];
}

export interface TableIndex {
  table: Table;
  fields: Record<string, Field>;
  rows: Record<string, Row>;
}

export type ValueIndex = Record<string, TableIndex>;

export interface PathParts {
  tableTitle: string;
  fieldTitle: string;
  rowLabel: string;
  /** The game's own texts where a translation is shown above; null when it is not translated. */
  tableOriginal: string | null;
  fieldOriginal: string | null;
  rowOriginal: string | null;
  fieldInfo: Field | undefined;
  value: string | undefined;
}

export interface Cell {
  table: Table;
  row: Row;
  field: Field;
  path: string;
  value: string;
}

export function buildIndex(values: ReadyValues | null): ValueIndex {
  const idx: ValueIndex = {};
  for (const table of values?.tables ?? []) {
    const fields: Record<string, Field> = {};
    const rows: Record<string, Row> = {};
    for (const f of table.fields) fields[f.id] = f;
    for (const r of table.rows) rows[r.id] = r;
    idx[table.id] = { table, fields, rows };
  }
  return idx;
}

export const cellPath = (table: string, field: string, row: string) => `db.${table}.${field}.${row}`;

/** "db.<table>.<field>.<row>" → "<table>.<field>". */
export const fieldKey = (path: string) => path.split('.').slice(1, 3).join('.');

/** "size: <rows> x <visible fields>". */
export const tableSize = ({ table, fields }: VisibleTable) => `size: ${table.rows.length} x ${fields.length}`;

export const tableTitle =(t: Pick<Table, 'id' | 'title'>) => t.title || t.id;
export const fieldTitleOf = (f: Pick<Field, 'id' | 'title'>) => f.title || f.id;
export const rowLabel = (r: Pick<Row, 'id' | 'label'>) => r.label || '#' + r.id;
/** A title's tooltip: its id, after the game's own text when a translation is shown. */
export const titleTip = (x: { id: string; original?: string | null }) => (x.original ? `${x.original} · ${x.id}` : x.id);

/** Whether a field shows under the value filters; "id" never does. */
export function fieldVisible(f: Field, filters: FieldFilters): boolean {
  if (f.id === ID_FIELD || (filters.onlyNumeric && !f.numeric)) return false;
  // null = the game JSON was not indexed: nothing to classify, so never hidden.
  return f.writes === null || !filters.hiddenShapes.has(f.writes);
}

export function pathParts(idx: ValueIndex, path: string): PathParts {
  const [, table = '', field = '', row = ''] = path.split('.');
  const t = idx[table];
  const f = t?.fields[field];
  const r = t?.rows[row];
  return {
    tableTitle: tableTitle(t?.table ?? { id: table, title: null }),
    fieldTitle: fieldTitleOf(f ?? { id: field, title: null }),
    rowLabel: rowLabel(r ?? { id: row, label: null }),
    tableOriginal: t?.table.original ?? null,
    fieldOriginal: f?.original ?? null,
    rowOriginal: r?.original ?? null,
    fieldInfo: f,
    value: r?.cells[field],
  };
}

/** Where selecting a whole field lands: the first row that has the cell, since a field's rule covers every row. */
export function firstCellPath(table: Table, field: string): string | undefined {
  const row = table.rows.find(r => r.cells[field] !== undefined);
  return row && cellPath(table.id, field, row.id);
}

/** "<table>.<field>" → "<table title>.<field title>", falling back to raw keys. */
export function fieldTitle(idx: ValueIndex, key: string): string {
  const [table = '', field = ''] = key.split('.');
  const t = idx[table];
  if (!t) return key;
  return tableTitle(t.table) + '.' + fieldTitleOf(t.fields[field] ?? { id: field, title: null });
}

/**
 * A write source for each client to word: a "self ± …" write with the fields it adds or subtracts (none = a constant),
 * any other bind-job write ("absolute"), a game write outside bind jobs, or a `set` and who sent it.
 */
export type SourceDescription =
  | { kind: 'relative'; op: string; refs: { key: string; title: string }[] }
  | { kind: 'absolute' }
  | { kind: 'other' }
  | { kind: 'set'; client: Client | null };

/** A write-source key (FormulaClassifier in the mod): "<op>:const", "<op>:<table>.<field>,…", "absolute" or "other". */
export function describeSource(idx: ValueIndex, src: string): SourceDescription {
  if (src === ABSOLUTE_SOURCE) return { kind: 'absolute' };
  if (src === OTHER_SOURCE) return { kind: 'other' };
  const tail = src.slice(2);
  return { kind: 'relative', op: src[0], refs: tail === 'const' ? [] : tail.split(',').map(key => ({ key, title: fieldTitle(idx, key) })) };
}

/** A log entry's source; a `set` has no formula. Null when the entry has none. */
export const describeLogSource = (idx: ValueIndex, e: LogEntry): SourceDescription | null =>
  e.origin === 'ui' ? { kind: 'set', client: e.client } : e.source ? describeSource(idx, e.source) : null;

/** A transform's effect as edited: a multiplier, or a script's source. */
export type TransformEdit = { effect: 'multiplier'; inc: number | null; dec: number | null } | { effect: 'script'; source: string };

/** The exclusions an edit starts from: the saved ones, plus "absolute" unless a script is saved, so a new script acts on "self ± …" writes only. */
export function startingExcluded(saved: Transform | null): Set<string> {
  const excluded = new Set(saved?.excluded);
  if (!saved?.script) excluded.add(ABSOLUTE_SOURCE);
  return excluded;
}

/**
 * The `transform` op args for an edit; every client edits through this. Exclusions keep only the field's listed "self ± …"
 * sources, or without that list the saved ones; "absolute" stays excluded only for a script, as a multiplier never acts on it.
 */
export function transformArgs(field: string, edit: TransformEdit, excluded: ReadonlySet<string>, sources: Sources | undefined, saved: Transform | null): TransformArgs {
  const relative = sources?.relative.length
    ? sources.relative.map(r => r.key).filter(k => excluded.has(k))
    : (saved?.excluded ?? []).filter(k => k !== ABSOLUTE_SOURCE);
  return edit.effect === 'multiplier'
    ? { field, excluded: relative, multiplier: { inc: edit.inc, dec: edit.dec } }
    : { field, excluded: excluded.has(ABSOLUTE_SOURCE) ? [...relative, ABSOLUTE_SOURCE] : relative, script: edit.source };
}

/** A multiplier in one line: both factors, and how many sources it skips. */
export const ruleSummary = ({ multiplier: m, excluded }: MultiplierTransform) =>
  `增加 ×${m.inc ?? '不變'}、減少 ×${m.dec ?? '不變'}` + (excluded.length ? `、排除 ${excluded.length} 個來源` : '');

/** Why a transform acts on no write, or null when it does. */
export const transformInactive = (t: Transform) => t.script?.inactive ?? (t.appliesToNone ? '沒有套用到任何寫入來源' : null);

/** A script's state in a word or two; "bad" when it is not doing its job. */
export const scriptStatus = (t: ScriptTransform) => {
  const inactive = transformInactive(t), errors = t.script.errors;
  return { text: inactive ? '未生效' : errors ? `出錯 ${errors} 次` : '生效中', bad: !!inactive || errors > 0 };
};

/** A transform's one-line state for the 已設定 strip and the panel header; title is why it is bad, if it is. */
export function transformStatus(t: Transform) {
  const inactive = transformInactive(t);
  return t.script
    ? { kind: 'script' as const, ...scriptStatus(t), title: inactive ?? t.script.lastError ?? '' }
    : { kind: 'multiplier' as const, text: ruleSummary(t) + (inactive ? '、未生效' : ''), bad: !!inactive, title: inactive ?? '' };
}

/**
 * One entry of the 已設定 list, keyed by its field key or cell path. A transform lists as its field, or as the field's
 * only cell when it has exactly one; a locked cell lists as itself, once even when it is that only cell.
 */
export type SettingEntry =
  | { kind: 'field'; key: string; transform: Transform }
  | { kind: 'cell'; key: string; transform: Transform | null };

export function settingEntries(values: ReadyValues | null, idx: ValueIndex): SettingEntry[] {
  if (!values) return [];
  const entries: SettingEntry[] = [];
  const listed = new Set<string>();
  for (const [key, transform] of Object.entries(values.transforms)) {
    const [table = '', field = ''] = key.split('.');
    const rows = idx[table]?.table.rows.filter(r => r.cells[field] !== undefined) ?? [];
    if (rows.length === 1) {
      const path = cellPath(table, field, rows[0].id);
      entries.push({ kind: 'cell', key: path, transform });
      listed.add(path);
    } else entries.push({ kind: 'field', key, transform });
  }
  for (const path of Object.keys(values.locks)) if (!listed.has(path)) entries.push({ kind: 'cell', key: path, transform: null });
  return entries;
}

/** Every cell of every field except "id", row by row. */
export function* cells(values: ReadyValues): Generator<Cell> {
  for (const table of values.tables) for (const row of table.rows) for (const field of table.fields) {
    if (field.id === ID_FIELD) continue;
    const value = row.cells[field.id];
    if (value === undefined) continue;
    yield { table, row, field, path: cellPath(table.id, field.id, row.id), value };
  }
}

const includes = (query: string, items: (string | null | undefined)[]) => {
  const q = query.trim().toLowerCase();
  return !q || items.some(x => !!x && x.toLowerCase().includes(q));
};

/** Value search: table title/id, row label, field title/id (translated and original) and path, case-insensitive; an empty query matches all. */
export const valueMatches = (query: string, c: Cell) =>
  includes(query, [c.table.title, c.table.original, c.table.id, c.row.label, c.row.original, c.field.title, c.field.original, c.field.id, c.path]);

/** Log filter: table, row and field titles (translated and original), path and source text, case-insensitive; an empty query matches all. */
export const logMatches = (query: string, p: PathParts, path: string, source: string) =>
  includes(query, [p.tableTitle, p.tableOriginal, p.rowLabel, p.rowOriginal, p.fieldTitle, p.fieldOriginal, path, source]);
