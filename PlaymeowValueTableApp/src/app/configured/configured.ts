import { Component, computed, inject } from '@angular/core';
import type { ReadyValues } from '../../../shared/api';
import { cellPath, fieldKey, firstCellPath, pathParts, ruleSummary, scriptStatus } from '../../../shared/values';
import { CellRow } from '../cell-row/cell-row';
import { GameStore } from '../game/game-store';
import { Tag } from '../tag/tag';

/** Whether the 已設定 group has any entry. */
export const hasSettings = (v: ReadyValues | null) => !!v && [v.rules, v.scripts, v.locks].some(r => Object.keys(r).length > 0);

/** The 已設定 group: every field with a multiplier or script, then every locked cell. */
@Component({
  selector: 'tbody[app-configured]',
  imports: [CellRow, Tag],
  templateUrl: './configured.html',
  styleUrl: './configured.scss',
})
export class Configured {
  protected readonly store = inject(GameStore);
  protected readonly shown = computed(() => hasSettings(this.store.values()));

  /** One entry per field even when it has both: the mod then keeps the multiplier and leaves the script inactive. */
  protected readonly fields = computed(() => {
    const values = this.store.values(), idx = this.store.index();
    if (!values) return [];
    const keys = new Set([...Object.keys(values.rules), ...Object.keys(values.scripts)]);
    return [...keys].map(key => {
      const [table = '', field = ''] = key.split('.');
      const t = idx[table], rule = values.rules[key], script = values.scripts[key];
      return {
        key,
        p: pathParts(idx, cellPath(table, field, '')),
        target: (t && firstCellPath(t.table, field)) ?? '',
        rule: rule && ruleSummary(rule),
        script: script && { ...scriptStatus(script), title: script.inactive ?? script.lastError ?? '' },
      };
    });
  });

  protected readonly locks = computed(() => Object.keys(this.store.values()?.locks ?? {}));

  protected readonly selectedField = computed(() => {
    const path = this.store.selected();
    return path ? fieldKey(path) : null;
  });
}
