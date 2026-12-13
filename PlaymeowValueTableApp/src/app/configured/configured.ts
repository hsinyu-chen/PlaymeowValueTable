import { Component, inject } from '@angular/core';
import { GameStore } from '../game/game-store';
import { EntryRow } from './entry-row';

/**
 * The 已設定 list: every field transform as its field, then every cell with a cell transform or a lock (see settingEntries).
 * One grid holds the rows so the columns line up: the controls at fixed widths on both ends, the names, status and value
 * (up to 8rem) sharing the rest, each cut short with an ellipsis only when the room runs out.
 */
@Component({
  selector: 'app-configured',
  imports: [EntryRow],
  templateUrl: './configured.html',
  styleUrl: './configured.scss',
})
export class Configured {
  protected readonly store = inject(GameStore);
}
