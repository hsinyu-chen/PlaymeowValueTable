import { Component, computed, inject, input, output } from '@angular/core';
import { type VisibleTable, tableTitle, titleTip } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { Icon } from '../icon/icon';
import { tableSizeText } from '../texts';

/** "db.<table>.<field>.<row>" → "<table>". */
const tableOfPath = (path: string) => path.split('.')[1];

/** The value tables to pick from; while searching, only the tables with matches and their match counts. */
@Component({
  selector: 'app-table-list',
  imports: [Icon],
  templateUrl: './table-list.html',
  styleUrl: './table-list.scss',
})
export class TableList {
  private readonly store = inject(GameStore);
  readonly tables = input.required<readonly VisibleTable[]>();
  /** Matches per table id while searching, otherwise null. */
  readonly matches = input.required<ReadonlyMap<string, number> | null>();
  readonly current = input.required<string | null>();
  readonly pick = output<string>();

  protected readonly entries = computed(() => {
    const values = this.store.values(), matches = this.matches();
    const transforms = Object.entries(values?.transforms ?? {}).filter(([, t]) => t.enabled);
    const multiplied = new Set(transforms.filter(([, t]) => t.multiplier).map(([key]) => key.split('.')[0]));
    const scripted = new Set(transforms.filter(([, t]) => t.script).map(([key]) => key.split('.')[0]));
    const locked = new Set(Object.keys(values?.locks ?? {}).map(tableOfPath));
    const pinned = new Set(this.store.pins().map(tableOfPath));
    return this.tables().flatMap(t => {
      const { table } = t, match = matches?.get(table.id);
      if (matches && !match) return [];
      return [{
        id: table.id,
        title: tableTitle(table),
        tip: titleTip(table),
        size: tableSizeText(t),
        match,
        multiplier: multiplied.has(table.id),
        script: scripted.has(table.id),
        lock: locked.has(table.id),
        pin: pinned.has(table.id),
      }];
    });
  });
}
