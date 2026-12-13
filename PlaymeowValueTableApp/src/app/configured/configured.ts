import { Component, computed, inject } from '@angular/core';
import { cellPath, pathParts, titleTip } from '../../../shared/values';
import { CellRow } from '../cell-row/cell-row';
import { GameStore } from '../game/game-store';
import { ListHead } from '../list-head/list-head';
import { EntryActions } from './entry-actions';

/**
 * The 已設定 group: every field transform as its field, then every cell with a cell transform or a lock (see settingEntries),
 * each with its actions. An entry whose field or cell is not in the current data shows dim and selects nothing.
 */
@Component({
  selector: 'tbody[app-configured]',
  imports: [CellRow, EntryActions, ListHead],
  templateUrl: './configured.html',
})
export class Configured {
  protected readonly store = inject(GameStore);
  protected readonly titleTip = titleTip;

  protected readonly entries = computed(() => {
    const idx = this.store.index();
    return this.store.settings().map(entry => {
      const [table = '', field = ''] = entry.key.split('.');
      return { entry, p: entry.kind === 'field' ? pathParts(idx, cellPath(table, field, '')) : null };
    });
  });

  protected selectField(key: string, exists: boolean) {
    if (exists) this.store.select({ field: key });
  }
}
