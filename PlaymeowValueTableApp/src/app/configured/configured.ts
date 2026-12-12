import { Component, computed, inject } from '@angular/core';
import { cellPath, pathParts, titleTip } from '../../../shared/values';
import { CellRow } from '../cell-row/cell-row';
import { GameStore } from '../game/game-store';
import { ListHead } from '../list-head/list-head';
import { Tag } from '../tag/tag';
import { transformStatus } from '../texts';

/** The 已設定 group: every field transform as its field, then every cell with a cell transform or a lock (see settingEntries). */
@Component({
  selector: 'tbody[app-configured]',
  imports: [CellRow, ListHead, Tag],
  templateUrl: './configured.html',
  styleUrl: './configured.scss',
})
export class Configured {
  protected readonly store = inject(GameStore);
  protected readonly titleTip = titleTip;

  protected readonly entries = computed(() => {
    const idx = this.store.index();
    return this.store.settings().map(e => {
      if (e.kind === 'cell') return { kind: e.kind, key: e.key, status: e.transform && transformStatus(e.transform) };
      const [table = '', field = ''] = e.key.split('.');
      return { kind: e.kind, key: e.key, status: transformStatus(e.transform), p: pathParts(idx, cellPath(table, field, '')) };
    });
  });
}
