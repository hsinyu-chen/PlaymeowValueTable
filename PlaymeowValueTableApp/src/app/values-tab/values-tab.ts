import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import type { WriteShape } from '../../../shared/api';
import { type Cell, type PathParts, cells, fieldKey, pathParts, valueMatches } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { Tag, TAGS, type TagKind, isTagKind } from '../tag/tag';
import { ToastService } from '../toast';

const MAX_ROWS = 400;
const AUTO_MS = 2000;

type Shape = Exclude<WriteShape, null>;
const SHAPES: { shape: Shape; tag?: TagKind }[] = [
  { shape: 'relative' },
  { shape: 'mixed', tag: 'mixed' },
  { shape: 'absolute', tag: 'absolute' },
  { shape: 'none', tag: 'none' },
];

interface ValueRow {
  cell: Cell;
  p: PathParts;
  tags: TagKind[];
}

@Component({
  selector: 'app-values-tab',
  imports: [Tag, NgTemplateOutlet],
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
  protected readonly legend = (['mixed', 'absolute', 'none', 'rule', 'lock'] as const).map(kind => ({ kind, text: TAGS[kind].legend }));

  protected readonly view = computed(() => {
    const values = this.store.values();
    if (!values) return null;
    const idx = this.store.index(), query = this.query(), onlyNumeric = this.onlyNumeric(), hidden = this.hiddenShapes();
    const pins = this.store.pins(), pinned = new Map<string, ValueRow>();
    const rows: ValueRow[] = [];
    let total = 0;
    const toRow = (cell: Cell): ValueRow => {
      const tags: TagKind[] = [];
      if (values.rules[fieldKey(cell.path)]) tags.push('rule');
      if (values.locks[cell.path] !== undefined) tags.push('lock');
      // Flag write shapes a multiplier does not fully act on.
      const shape = cell.field.writes;
      if (cell.field.numeric && shape !== 'relative' && isTagKind(shape)) tags.push(shape);
      return { cell, p: pathParts(idx, cell.path), tags };
    };
    for (const cell of cells(values)) {
      // Pinned cells ignore every filter and the row cap.
      if (pins.includes(cell.path)) {
        pinned.set(cell.path, toRow(cell));
        continue;
      }
      if (onlyNumeric && !cell.field.numeric) continue;
      // null = the game JSON was not indexed: nothing to classify, so never hidden.
      if (cell.field.writes !== null && hidden.has(cell.field.writes)) continue;
      if (!valueMatches(query, cell)) continue;
      if (++total > MAX_ROWS) continue;
      rows.push(toRow(cell));
    }
    return {
      pinned: pins.map(path => ({ path, row: pinned.get(path) })),
      rows,
      count: total > MAX_ROWS ? `顯示 ${MAX_ROWS} / ${total} 筆，請縮小搜尋` : `${total} 筆`,
    };
  });

  protected togglePin(event: Event, path: string) {
    event.stopPropagation();
    this.store.togglePin(path);
  }

  constructor() {
    const timer = setInterval(() => {
      if (this.auto() && this.store.state()?.ready) this.store.loadValues().catch(() => {});
    }, AUTO_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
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
