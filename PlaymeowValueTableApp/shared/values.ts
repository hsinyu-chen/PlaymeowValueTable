import type {
  Client, Field, LogEntry, ReadyValues, Row, Sources, Table, Transform, TransformArgs, TransformTarget, Transforms, WriteShape,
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

export const tableTitle =(t: Pick<Table, 'id' | 'title'>) => t.title || t.id;
export const fieldTitleOf = (f: Pick<Field, 'id' | 'title'>) => f.title || f.id;
export const rowLabel = (r: Pick<Row, 'id' | 'label'>) => r.label || '#' + r.id;
/** A title's tooltip: its id, after the game's own text when a translation is shown. */
export const titleTip = (x: { id: string; original?: string | null }) => (x.original ? `${x.original} · ${x.id}` : x.id);
/** A listed name's tooltip: the shown name, then the game's own text and the key where they differ from it. */
export const nameTip = (shown: string, original: string | null | undefined, key: string) =>
  [...new Set([shown, original, key].filter(x => !!x))].join(' · ');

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

/** Tooltips of a listed cell's table, row and field names, from its path (a field's path has an empty row). */
export function pathTips(p: PathParts, path: string) {
  const [, table = '', field = '', row = ''] = path.split('.');
  return { table: nameTip(p.tableTitle, p.tableOriginal, table), row: nameTip(p.rowLabel, p.rowOriginal, row), field: nameTip(p.fieldTitle, p.fieldOriginal, field) };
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

const own = <T>(record: Record<string, T>, key: string) => (Object.hasOwn(record, key) ? record[key] : undefined);

/** The field key of a transform target; a cell's is its field's, whose write sources it shares. */
export const targetField = (target: TransformTarget) => (target.cell !== undefined ? fieldKey(target.cell) : target.field);

/** The transform the target itself has saved: the field's, or the cell's own (never its field's); null when none. */
export const savedTransform = (saved: Transforms, target: TransformTarget): Transform | null =>
  (target.cell !== undefined ? own(saved.cellTransforms, target.cell) : own(saved.transforms, target.field)) ?? null;

/** The transform that acts on a cell's writes: its own enabled cell transform, else its field's enabled one; null when neither. */
export type GoverningTransform = { target: TransformTarget; transform: Transform };

export function governingTransform(saved: Transforms, path: string): GoverningTransform | null {
  const cell = own(saved.cellTransforms, path);
  if (cell?.enabled) return { target: { cell: path }, transform: cell };
  const field = fieldKey(path), t = own(saved.transforms, field);
  return t?.enabled ? { target: { field }, transform: t } : null;
}

/**
 * The exclusions an edit of the target starts from: its saved ones, plus "absolute" unless it has a saved script, so a new
 * script acts on "self ± …" writes only.
 */
export function startingExcluded(saved: Transforms, target: TransformTarget): Set<string> {
  const t = savedTransform(saved, target);
  const excluded = new Set(t?.excluded);
  if (!t?.script) excluded.add(ABSOLUTE_SOURCE);
  return excluded;
}

/**
 * The `transform` op args for an edit of the target; every client edits through this. Exclusions keep only the field's
 * listed "self ± …" sources, or without that list the target's saved ones; "absolute" stays excluded only for a script, as
 * a multiplier never acts on it.
 */
export function transformArgs(
  saved: Transforms, target: TransformTarget, edit: TransformEdit, excluded: ReadonlySet<string>, sources: Sources | undefined,
): TransformArgs {
  const relative = sources?.relative.length
    ? sources.relative.map(r => r.key).filter(k => excluded.has(k))
    : (savedTransform(saved, target)?.excluded ?? []).filter(k => k !== ABSOLUTE_SOURCE);
  return edit.effect === 'multiplier'
    ? { ...target, excluded: relative, multiplier: { inc: edit.inc, dec: edit.dec } }
    : { ...target, excluded: excluded.has(ABSOLUTE_SOURCE) ? [...relative, ABSOLUTE_SOURCE] : relative, script: edit.source };
}

/**
 * Why a transform acts on no write: it is disabled, the mod's reason its script does not run, or it applies to none of the
 * field's sources.
 */
export type Inactive = { cause: 'disabled' } | { cause: 'script'; reason: string } | { cause: 'no-source' };

/** Why a transform acts on no write, or null when it does; being disabled comes first. */
export function transformInactive(t: Transform): Inactive | null {
  if (!t.enabled) return { cause: 'disabled' };
  const reason = t.script?.inactive;
  if (reason != null) return { cause: 'script', reason };
  return t.appliesToNone ? { cause: 'no-source' } : null;
}

/**
 * "disabled" when the transform is switched off, "inactive" when it acts on no write for another reason, "failing" after its
 * script failed runs, else "active".
 */
export type TransformState = 'active' | 'failing' | 'inactive' | 'disabled';

export function transformState(t: Transform): TransformState {
  const inactive = transformInactive(t);
  return inactive ? (inactive.cause === 'disabled' ? 'disabled' : 'inactive') : t.script?.errors ? 'failing' : 'active';
}

/**
 * One entry of the 已設定 list, keyed by its field key or cell path: every field transform as its field, then every cell
 * with a cell transform or a lock as that cell, once; a cell entry's transform is the cell's own.
 */
export type SettingEntry =
  | { kind: 'field'; key: string; transform: Transform }
  | { kind: 'cell'; key: string; transform: Transform | null };

export function settingEntries(values: ReadyValues | null): SettingEntry[] {
  if (!values) return [];
  const entries: SettingEntry[] = Object.entries(values.transforms).map(([key, transform]) => ({ kind: 'field', key, transform }));
  for (const [key, transform] of Object.entries(values.cellTransforms)) entries.push({ kind: 'cell', key, transform });
  for (const path of Object.keys(values.locks)) if (!Object.hasOwn(values.cellTransforms, path)) entries.push({ kind: 'cell', key: path, transform: null });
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
