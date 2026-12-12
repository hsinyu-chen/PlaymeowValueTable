import { Component, computed, inject } from '@angular/core';
import { cellPath, firstCellPath, pathParts } from '../../../shared/values';
import { GameStore } from '../game/game-store';

@Component({
  selector: 'app-rules-tab',
  templateUrl: './rules-tab.html',
  styleUrl: './rules-tab.scss',
})
export class RulesTab {
  protected readonly store = inject(GameStore);

  protected readonly rules = computed(() => {
    const values = this.store.values(), idx = this.store.index();
    return Object.entries(values?.rules ?? {}).map(([key, rule]) => {
      const [table = '', field = ''] = key.split('.');
      const t = idx[table];
      const p = pathParts(idx, cellPath(table, field, ''));
      return {
        key,
        path: (t && firstCellPath(t.table, field)) ?? '',
        tableTitle: p.tableTitle,
        fieldTitle: p.fieldTitle,
        inc: rule.inc ?? '—',
        dec: rule.dec ?? '—',
        excluded: rule.excluded.length || '',
      };
    });
  });

  protected readonly locks = computed(() => {
    const values = this.store.values(), idx = this.store.index();
    return Object.entries(values?.locks ?? {}).map(([path, locked]) => ({ path, locked, p: pathParts(idx, path) }));
  });
}
