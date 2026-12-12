import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import {
  type FieldFilters, type PathParts, type Shape, type VisibleTable, cells, fieldKey, fieldVisible, pathParts, tableSize, valueMatches,
} from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { TableList } from '../table-list/table-list';
import { Tag, TAGS, type TagKind, fieldTags } from '../tag/tag';
import { ToastService } from '../toast';
import { ValueGrid } from '../value-grid/value-grid';

const MAX_ROWS = 400;
const AUTO_MS = 2000;

const SHAPES: { shape: Shape; tag?: TagKind }[] = [
  { shape: 'relative' },
  { shape: 'mixed', tag: 'mixed' },
  { shape: 'absolute', tag: 'absolute' },
  { shape: 'none', tag: 'none' },
];

/** One cell as a row of the pins strip or the search results. */
interface ListRow {
  path: string;
  p: PathParts;
  tags: TagKind[];
  pinned: boolean;
}

@Component({
  selector: 'app-values-tab',
  imports: [Tag, NgTemplateOutlet, TableList, ValueGrid],
  templateUrl: './values-tab.html',
  styleUrl: './values-tab.scss',
})
export class ValuesTab {
  protected readonly store = inject(GameStore);
  private readonly toast = inject(ToastService);

  protected readonly query = signal('');
  protected readonly onlyNumeric = signal(true);
  protected readonly auto = signal(false);
  protected readonly shapes = SHAPES;
  protected readonly hiddenShapes = signal<ReadonlySet<Shape>>(new Set());
  protected readonly legendOpen = signal(false);
  protected readonly legend = (['mixed', 'absolute', 'none', 'rule', 'script', 'lock'] as const).map(kind => ({ kind, text: TAGS[kind].legend }));

  private readonly filters = computed<FieldFilters>(() => ({ onlyNumeric: this.onlyNumeric(), hiddenShapes: this.hiddenShapes() }));

  /** Tables with at least one visible field, in game order. */
  protected readonly tables = computed<VisibleTable[]>(() => {
    const filters = this.filters();
    return (this.store.values()?.tables ?? []).flatMap(table => {
      const fields = table.fields.filter(f => fieldVisible(f, filters));
      return fields.length ? [{ table, fields }] : [];
    });
  });

  /** Follows the selected cell's table; picking a table in the list overrides it until the selection changes. */
  private readonly picked = linkedSignal<string | null>(() => this.store.selected()?.split('.')[1] ?? null);
  protected readonly current = computed(() => {
    const tables = this.tables(), id = this.picked();
    return tables.find(t => t.table.id === id) ?? tables[0] ?? null;
  });

  protected readonly search = computed(() => {
    const values = this.store.values(), query = this.query();
    if (!values || !query.trim()) return null;
    const filters = this.filters();
    const rows: ListRow[] = [];
    const matches = new Map<string, number>();
    let total = 0;
    for (const cell of cells(values)) {
      if (!fieldVisible(cell.field, filters) || !valueMatches(query, cell)) continue;
      matches.set(cell.table.id, (matches.get(cell.table.id) ?? 0) + 1);
      if (++total <= MAX_ROWS) rows.push(this.listRow(cell.path));
    }
    return { rows, matches, total };
  });

  /** Pins in pin order, ignoring every filter; a pin whose cell no longer exists has no row. */
  protected readonly pinned = computed(() => {
    if (!this.store.values()) return [];
    return this.store.pins().map(path => {
      const row = this.listRow(path);
      return { path, row: row.p.value === undefined ? null : row };
    });
  });

  protected readonly count = computed(() => {
    const s = this.search();
    if (s) return s.total > MAX_ROWS ? `顯示 ${MAX_ROWS} / ${s.total} 筆，請縮小搜尋` : `${s.total} 筆`;
    const t = this.current();
    return t ? tableSize(t) : '';
  });

  constructor() {
    const timer = setInterval(() => {
      if (this.auto() && this.store.state()?.ready) this.store.loadValues().catch(() => {});
    }, AUTO_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private listRow(path: string): ListRow {
    const values = this.store.values();
    const p = pathParts(this.store.index(), path);
    const tags = p.fieldInfo ? fieldTags(p.fieldInfo, fieldKey(path), values) : [];
    if (values?.locks[path] !== undefined) tags.push('lock');
    return { path, p, tags, pinned: this.store.pins().includes(path) };
  }

  protected pick(table: string) {
    this.query.set('');
    this.picked.set(table);
  }

  protected togglePin(event: Event, path: string) {
    event.stopPropagation();
    this.store.togglePin(path);
  }

  protected showShape(shape: Shape, on: boolean) {
    const next = new Set(this.hiddenShapes());
    if (on) next.delete(shape);
    else next.add(shape);
    this.hiddenShapes.set(next);
  }

  protected refresh() {
    this.store.loadValues().catch(e => this.toast.error((e as Error).message));
  }
}
