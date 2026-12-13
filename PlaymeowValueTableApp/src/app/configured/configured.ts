import { Component, inject } from '@angular/core';
import { GameStore } from '../game/game-store';
import { ListHead } from '../list-head/list-head';
import { EntryRow } from './entry-row';

/**
 * The 已設定 list, a cell list (styles.scss): every field transform as its field, then every cell with a cell transform or a
 * lock (see settingEntries). Its rows add the 啟用 switch after the pin, the status after the tags, and 移除 at the end.
 */
@Component({
  selector: 'app-configured',
  imports: [EntryRow, ListHead],
  templateUrl: './configured.html',
  styleUrl: './configured.scss',
  host: { class: 'cell-list' },
})
export class Configured {
  protected readonly store = inject(GameStore);
}
