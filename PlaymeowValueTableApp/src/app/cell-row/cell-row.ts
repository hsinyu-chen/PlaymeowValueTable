import { Component, computed, inject, input } from '@angular/core';
import { pathParts, pathTips } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { GoneMark } from '../gone-mark/gone-mark';
import { Icon } from '../icon/icon';
import { Tag, cellTags } from '../tag/tag';
import { inParens, pinTip } from '../texts';

/**
 * One cell as a row of a cell list (pins, search results): pin, titles, value and tags; a cell that no longer exists shows
 * its keys dim with its own tags and the gone mark, and selects nothing.
 */
@Component({
  selector: '[app-cell-row]',
  imports: [GoneMark, Icon, Tag],
  templateUrl: './cell-row.html',
  host: {
    '[class.row]': 'exists()',
    '[class.sel]': 'exists() && store.selected()?.cell === path()',
    '[class.gone-entry]': '!exists()',
    '(click)': 'select()',
  },
})
export class CellRow {
  readonly path = input.required<string>();
  protected readonly store = inject(GameStore);

  protected readonly p = computed(() => pathParts(this.store.index(), this.path()));
  protected readonly exists = computed(() => this.p().value !== undefined);
  protected readonly tags = computed(() => cellTags(this.path(), this.p(), this.store.values()));
  protected readonly locked = computed(() => this.store.values()?.locks[this.path()]);
  protected readonly pinned = computed(() => this.store.pins().includes(this.path()));
  protected readonly tips = computed(() => pathTips(this.p(), this.path()));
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
