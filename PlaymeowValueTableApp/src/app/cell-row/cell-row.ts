import { Component, computed, inject, input } from '@angular/core';
import { fieldKey, pathParts, titleTip } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { Tag, cellTag, fieldTags } from '../tag/tag';
import { inParens, pinTip } from '../texts';

/**
 * One cell as a list row: pin, titles, value, tags and any projected content; a cell that no longer exists shows dim with its
 * own tags only and selects nothing.
 */
@Component({
  selector: 'tr[app-cell-row]',
  imports: [Tag],
  templateUrl: './cell-row.html',
  host: {
    '[class.row]': 'exists()',
    '[class.sel]': 'exists() && store.selected()?.cell === path()',
    '(click)': 'select()',
  },
})
export class CellRow {
  readonly path = input.required<string>();
  protected readonly store = inject(GameStore);

  protected readonly p = computed(() => pathParts(this.store.index(), this.path()));
  protected readonly exists = computed(() => this.p().value !== undefined);
  protected readonly tags = computed(() => {
    const info = this.p().fieldInfo, values = this.store.values(), own = cellTag(this.path(), values);
    return [...(info && this.exists() ? fieldTags(info, fieldKey(this.path()), values) : []), ...(own ? [own] : [])];
  });
  protected readonly locked = computed(() => this.store.values()?.locks[this.path()]);
  protected readonly pinned = computed(() => this.store.pins().includes(this.path()));
  protected readonly titleTip = titleTip;
  protected readonly pinTip = pinTip;
  protected readonly inParens = inParens;

  protected select() {
    if (this.exists()) this.store.select({ cell: this.path() });
  }

  protected togglePin(event: Event) {
    event.stopPropagation();
    this.store.togglePin(this.path());
  }
}
