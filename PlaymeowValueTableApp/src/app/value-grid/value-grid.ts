import { Component, computed, inject, input } from '@angular/core';
import type { Field, Row } from '../../../shared/api';
import { type VisibleTable, cellPath, fieldTitleOf, nameTip, rowLabel } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { Icon } from '../icon/icon';
import { Tag, cellTag, fieldTags } from '../tag/tag';

/** One table as a grid of rows × fields: a field's header selects the field, a cell the cell. */
@Component({
  selector: 'app-value-grid',
  imports: [Icon, Tag],
  templateUrl: './value-grid.html',
  styleUrl: './value-grid.scss',
})
export class ValueGrid {
  protected readonly store = inject(GameStore);
  readonly table = input.required<VisibleTable>();

  protected readonly rows = computed(() => this.table().table.rows);
  protected readonly fields = computed(() => this.table().fields);
  protected readonly tags = computed(() => {
    const values = this.store.values();
    return new Map(this.fields().map(f => [f.id, fieldTags(f, this.fieldKey(f), values)]));
  });
  protected readonly pinned = computed(() => new Set(this.store.pins()));
  /** The selected field's id when it belongs to this table. */
  protected readonly selectedField = computed(() => {
    const key = this.store.selected()?.field, prefix = this.table().table.id + '.';
    return key?.startsWith(prefix) ? key.slice(prefix.length) : null;
  });

  protected readonly fieldTitle = fieldTitleOf;
  protected readonly rowLabel = rowLabel;
  protected readonly nameTip = nameTip;

  protected fieldKey(field: Field) {
    return `${this.table().table.id}.${field.id}`;
  }

  protected path(row: Row, field: Field) {
    return cellPath(this.table().table.id, field.id, row.id);
  }

  protected locked(path: string) {
    return this.store.values()?.locks[path] !== undefined;
  }

  protected cellTag(path: string) {
    return cellTag(path, this.store.values());
  }
}
