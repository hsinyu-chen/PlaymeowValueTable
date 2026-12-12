import type { ReadyValues, TitlesArgs } from './api';
import { ID_FIELD } from './values';

/** Longest translation the mod stores; must match Titles.MaxLength in the mod. */
export const TITLE_MAX_LENGTH = 200;
export const TITLE_FILE_FORMAT = 'playmeow-names';
/** The interchange format this version writes and the newest it reads. */
export const TITLE_FILE_VERSION = 1;
/** Bytes of entries per `titles` request: the mod drops a request line over 64 KB (PipeServer.MaxRequest). */
const BATCH_BYTES = 60_000;

/** A merge batch: original title → translation; null deletes. */
export type TitleEntries = TitlesArgs['entries'];

/** The interchange file: original title → translation under "names", empty when untranslated; null on import deletes. `game` is informational. */
export interface TitleFile {
  format: typeof TITLE_FILE_FORMAT;
  version: number;
  game: string;
  names: Record<string, string>;
}

export type TitleScope = 'all' | 'untranslated';

export interface TitleExportOptions {
  scope: TitleScope;
  /** Only titles of numeric fields, of tables that have one, and of rows holding a numeric cell. */
  numericOnly: boolean;
}

export type TitleFileError =
  | { error: 'not-title-file' }
  | { error: 'newer-title-file'; version: number; supported: number }
  | { error: 'bad-title-entry'; original: string; reason: 'empty-original' | 'not-text' | 'too-long' };

/** A parsed file against this game: what to send, and what happens to every entry. */
export interface TitleImport {
  /** The file's `game`, if it names one. */
  game: string | null;
  /** New or changed translations of this game's titles, and deletions of stored ones; in file order. */
  entries: TitleEntries;
  apply: number;
  /** Translations already stored as they are. */
  unchanged: number;
  deletions: number;
  /** Translations of titles this game does not have; they are not sent. */
  notInGame: number;
  /** Empty (untranslated) entries, and nulls with no stored translation to delete. */
  blank: number;
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const stored = (values: ReadyValues, original: string | null) =>
  original !== null && Object.hasOwn(values.titles, original) ? values.titles[original] : undefined;

/** Every table title, field title (never "id"'s) and row label of the game once, table by table, in game order. */
export function gameTitles(values: ReadyValues, numericOnly = false): string[] {
  const seen = new Set<string>();
  const add = (s: string | null) => {
    if (s) seen.add(s);
  };
  for (const t of values.tables) {
    const fields = t.fields.filter(f => f.id !== ID_FIELD && (!numericOnly || f.numeric));
    if (!fields.length) continue;
    add(t.title);
    for (const f of fields) add(f.title);
    for (const r of t.rows) if (fields.some(f => r.cells[f.id] !== undefined)) add(r.label);
  }
  return [...seen];
}

/** The values with every translated table/field title and row label replaced; `original` keeps the game's text. */
export function translateValues(values: ReadyValues): ReadyValues {
  const named = <T extends { title: string | null; original?: string | null }>(x: T): T => {
    const t = stored(values, x.title);
    return t === undefined ? x : { ...x, title: t, original: x.title };
  };
  return {
    ...values,
    tables: values.tables.map(table => ({
      ...named(table),
      fields: table.fields.map(named),
      rows: table.rows.map(r => {
        const t = stored(values, r.label);
        return t === undefined ? r : { ...r, label: t, original: r.label };
      }),
    })),
  };
}

/** The game's titles as an interchange file; translated ones carry their translation. */
export function buildTitleFile(values: ReadyValues, game: string, { scope, numericOnly }: TitleExportOptions): TitleFile {
  const titles = gameTitles(values, numericOnly).flatMap(original => {
    const t = stored(values, original);
    return scope === 'untranslated' && t !== undefined ? [] : [[original, t ?? '']];
  });
  return { format: TITLE_FILE_FORMAT, version: TITLE_FILE_VERSION, game, names: Object.fromEntries(titles) };
}

/** Each version's titles in the current shape; a newer format adds its reader here and converts the older ones. */
const READERS: Record<number, (doc: Record<string, unknown>) => unknown> = {
  1: doc => doc['names'],
};

/**
 * Reads an interchange file against this game. Only titles this game has take effect, so another game's file is valid.
 * An empty translation means untranslated, as the export writes it, and never deletes: only null deletes a stored one,
 * so a blank in another game's file or in an older export keeps the translation. Any bad entry fails the whole file.
 */
export function parseTitleFile(doc: unknown, values: ReadyValues): TitleImport | TitleFileError {
  if (!isObject(doc) || doc['format'] !== TITLE_FILE_FORMAT) return { error: 'not-title-file' };
  const version = doc['version'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return { error: 'not-title-file' };
  if (version > TITLE_FILE_VERSION) return { error: 'newer-title-file', version, supported: TITLE_FILE_VERSION };
  const titles = READERS[version](doc);
  if (!isObject(titles)) return { error: 'not-title-file' };

  const ours = new Set(gameTitles(values));
  const result: TitleImport = { game: typeof doc['game'] === 'string' ? doc['game'] : null, entries: {}, apply: 0, unchanged: 0, deletions: 0, notInGame: 0, blank: 0 };
  const send: [string, string | null][] = [];
  for (const [original, value] of Object.entries(titles)) {
    if (!original) return { error: 'bad-title-entry', original, reason: 'empty-original' };
    if (value !== null && typeof value !== 'string') return { error: 'bad-title-entry', original, reason: 'not-text' };
    const translation = value?.trim() ?? '';
    if (translation.length > TITLE_MAX_LENGTH) return { error: 'bad-title-entry', original, reason: 'too-long' };
    const saved = stored(values, original);
    if (value === null) {
      if (saved === undefined) result.blank++;
      else {
        send.push([original, null]);
        result.deletions++;
      }
    } else if (!translation) result.blank++;
    else if (!ours.has(original)) result.notInGame++;
    else if (saved === translation) result.unchanged++;
    else {
      send.push([original, translation]);
      result.apply++;
    }
  }
  result.entries = Object.fromEntries(send);
  return result;
}

const utf8 = new TextEncoder();

/** Splits a merge into `titles` requests the mod accepts, each under its request size limit. */
export function titleBatches(entries: TitleEntries): TitleEntries[] {
  const batches: TitleEntries[] = [];
  let batch: [string, string | null][] = [];
  let size = 0;
  for (const entry of Object.entries(entries)) {
    const bytes = utf8.encode(JSON.stringify(entry)).length;
    if (batch.length && size + bytes > BATCH_BYTES) {
      batches.push(Object.fromEntries(batch));
      batch = [];
      size = 0;
    }
    batch.push(entry);
    size += bytes;
  }
  if (batch.length) batches.push(Object.fromEntries(batch));
  return batches;
}
