import { Component, computed, inject } from '@angular/core';
import { cellPath, pathParts } from '../../../shared/values';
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
      // A rule covers every row; selecting it opens the first one.
      const firstRow = idx[table]?.table.rows[0];
      const path = cellPath(table, field, firstRow?.id ?? '');
      const p = pathParts(idx, path);
      return {
        key,
        path: firstRow ? path : '',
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
