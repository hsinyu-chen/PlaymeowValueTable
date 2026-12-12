import { Component, computed, inject } from '@angular/core';
import type { ReadyValues } from '../../../shared/api';
import { cellPath, fieldKey, firstCellPath, pathParts, transformStatus } from '../../../shared/values';
import { CellRow } from '../cell-row/cell-row';
import { GameStore } from '../game/game-store';
import { ListHead } from '../list-head/list-head';
import { Tag } from '../tag/tag';

/** Whether the 已設定 group has any entry; the group is rendered only then. */
export const hasSettings = (v: ReadyValues | null) => !!v && [v.transforms, v.locks].some(r => Object.keys(r).length > 0);

/** The 已設定 group: every field with a multiplier or script, then every locked cell. */
@Component({
  selector: 'tbody[app-configured]',
  imports: [CellRow, ListHead, Tag],
  templateUrl: './configured.html',
  styleUrl: './configured.scss',
})
export class Configured {
  protected readonly store = inject(GameStore);

  protected readonly fields = computed(() => {
    const values = this.store.values(), idx = this.store.index();
    if (!values) return [];
    return Object.entries(values.transforms).map(([key, transform]) => {
      const [table = '', field = ''] = key.split('.');
      const t = idx[table];
      return {
        key,
        p: pathParts(idx, cellPath(table, field, '')),
        target: (t && firstCellPath(t.table, field)) ?? '',
        status: transformStatus(transform),
      };
    });
  });

  protected readonly locks = computed(() => Object.keys(this.store.values()?.locks ?? {}));

  protected readonly selectedField = computed(() => {
    const path = this.store.selected();
    return path ? fieldKey(path) : null;
  });
}
