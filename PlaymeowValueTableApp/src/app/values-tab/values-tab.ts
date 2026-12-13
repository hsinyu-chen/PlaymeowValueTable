import { Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { type FieldFilters, type Shape, type VisibleTable, cells, fieldVisible, targetField, valueMatches } from '../../../shared/values';
import { CellRow } from '../cell-row/cell-row';
import { Configured } from '../configured/configured';
import { GameStore } from '../game/game-store';
import { GoneMark } from '../gone-mark/gone-mark';
import { ListHead } from '../list-head/list-head';
import { TableList } from '../table-list/table-list';
import { Tag, TAGS, type TagKind } from '../tag/tag';
import { tableSizeText } from '../texts';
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

@Component({
  selector: 'app-values-tab',
  imports: [Tag, TableList, ValueGrid, CellRow, Configured, GoneMark, ListHead],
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
  protected readonly hiddenShapes = signal<ReadonlySet<Shape>>(new Set(['absolute', 'none']));
  protected readonly legendOpen = signal(false);
  protected readonly legend = (['mixed', 'absolute', 'none', 'multiplier', 'script', 'cell-multiplier', 'cell-script', 'lock'] as const)
    .map(kind => ({ kind, text: TAGS[kind].legend }));

  private readonly filters = computed<FieldFilters>(() => ({ onlyNumeric: this.onlyNumeric(), hiddenShapes: this.hiddenShapes() }));

  /** Tables with at least one visible field, in game order. */
  protected readonly tables = computed<VisibleTable[]>(() => {
    const filters = this.filters();
    return (this.store.values()?.tables ?? []).flatMap(table => {
      const fields = table.fields.filter(f => fieldVisible(f, filters));
      return fields.length ? [{ table, fields }] : [];
    });
  });

  /** Follows the selected field's or cell's table; picking a table in the list overrides it until the next selection. */
  private readonly picked = linkedSignal<string | null>(() => {
    const s = this.store.selected();
    return s ? targetField(s).split('.')[0] : null;
  });
  protected readonly current = computed(() => {
    const tables = this.tables(), id = this.picked();
    return tables.find(t => t.table.id === id) ?? tables[0] ?? null;
  });

  protected readonly search = computed(() => {
    const values = this.store.values(), query = this.query();
    if (!values || !query.trim()) return null;
    const filters = this.filters();
    const rows: string[] = [];
    const matches = new Map<string, number>();
    let total = 0;
    for (const cell of cells(values)) {
      if (!fieldVisible(cell.field, filters) || !valueMatches(query, cell)) continue;
      matches.set(cell.table.id, (matches.get(cell.table.id) ?? 0) + 1);
      if (++total <= MAX_ROWS) rows.push(cell.path);
    }
    return { rows, matches, total };
  });

  protected readonly settingsShown = computed(() => this.store.settings().length > 0);
  /** Pins not already listed as a cell under 已設定. */
  protected readonly pinsShown = computed(() => {
    const listed = new Set(this.store.settings().flatMap(e => (e.kind === 'cell' ? [e.key] : [])));
    return this.store.pins().filter(p => !listed.has(p));
  });
  protected readonly stripShown = computed(() => this.settingsShown() || this.pinsShown().length > 0);

  protected readonly count = computed(() => {
    const s = this.search();
    if (s) return s.total > MAX_ROWS ? $localize`顯示 ${MAX_ROWS}:shown: / ${s.total}:total: 筆，請縮小搜尋` : $localize`${s.total}:total: 筆`;
    const t = this.current();
    return t ? tableSizeText(t) : '';
  });

  constructor() {
    const timer = setInterval(() => {
      if (this.auto() && this.store.state()?.ready) this.store.loadValues().catch(() => {});
    }, AUTO_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected pick(table: string) {
    this.query.set('');
    this.picked.set(table);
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
