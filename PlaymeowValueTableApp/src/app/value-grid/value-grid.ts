import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import type { Field, Row } from '../../../shared/api';
import { type VisibleTable, cellPath, fieldTitleOf, rowLabel } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { Tag, fieldTags } from '../tag/tag';

/** Tables at least this many times wider (visible fields) than tall (rows) show fields as rows. */
const TRANSPOSE_RATIO = 3;

/** One table as a grid: rows × fields, or fields × rows when the table is a single row or much wider than tall. */
@Component({
  selector: 'app-value-grid',
  imports: [Tag, NgTemplateOutlet],
  templateUrl: './value-grid.html',
  styleUrl: './value-grid.scss',
})
export class ValueGrid {
  protected readonly store = inject(GameStore);
  readonly table = input.required<VisibleTable>();

  protected readonly rows = computed(() => this.table().table.rows);
  protected readonly fields = computed(() => this.table().fields);
  protected readonly transposed = computed(() => {
    const rows = this.rows().length;
    return rows === 1 || this.fields().length >= TRANSPOSE_RATIO * rows;
  });
  protected readonly tags = computed(() => {
    const id = this.table().table.id, rules = this.store.values()?.rules ?? {};
    return new Map(this.fields().map(f => [f.id, fieldTags(f, !!rules[`${id}.${f.id}`])]));
  });
  protected readonly pinned = computed(() => new Set(this.store.pins()));

  protected readonly fieldTitle = fieldTitleOf;
  protected readonly rowLabel = rowLabel;

  protected path(row: Row, field: Field) {
    return cellPath(this.table().table.id, field.id, row.id);
  }

  protected locked(path: string) {
    return this.store.values()?.locks[path] !== undefined;
  }

  /** A field's rule covers every row; selecting the field opens its first row. */
  protected selectField(field: Field) {
    const first = this.rows()[0];
    if (first) this.store.select(this.path(first, field));
  }
}
