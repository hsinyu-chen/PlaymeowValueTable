import { Component, computed, inject } from '@angular/core';
import { cellPath, firstCellPath, pathParts, scriptStatus } from '../../../shared/values';
import { GameStore } from '../game/game-store';

@Component({
  selector: 'app-rules-tab',
  templateUrl: './rules-tab.html',
  styleUrl: './rules-tab.scss',
})
export class RulesTab {
  protected readonly store = inject(GameStore);

  protected readonly rules = computed(() =>
    Object.entries(this.store.values()?.rules ?? {}).map(([key, rule]) => ({
      ...this.fieldRow(key),
      inc: rule.inc ?? '—',
      dec: rule.dec ?? '—',
      excluded: rule.excluded.length || '',
    })),
  );

  protected readonly scripts = computed(() =>
    Object.entries(this.store.values()?.scripts ?? {}).map(([key, script]) => {
      const status = scriptStatus(script);
      return {
        ...this.fieldRow(key),
        source: script.source,
        status: status.text,
        statusTitle: script.inactive ?? script.lastError ?? '',
        bad: status.bad,
      };
    }),
  );

  /** A field-wide entry: its titles, and the cell selecting it lands on. */
  private fieldRow(key: string) {
    const idx = this.store.index();
    const [table = '', field = ''] = key.split('.');
    const t = idx[table];
    const p = pathParts(idx, cellPath(table, field, ''));
    return { key, path: (t && firstCellPath(t.table, field)) ?? '', tableTitle: p.tableTitle, fieldTitle: p.fieldTitle };
  }

  protected readonly locks = computed(() => {
    const values = this.store.values(), idx = this.store.index();
    return Object.entries(values?.locks ?? {}).map(([path, locked]) => ({ path, locked, p: pathParts(idx, path) }));
  });
}
