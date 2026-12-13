import { Component, computed, inject, input } from '@angular/core';
import type { EnableArgs, LockArgs, TransformArgs } from '../../../shared/api';
import { type SettingEntry, cellPath, pathParts, pathTips } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { GoneMark } from '../gone-mark/gone-mark';
import { Icon } from '../icon/icon';
import { Tag, cellTags, transformTag } from '../tag/tag';
import { inParens, pinTip, transformStatus } from '../texts';

/**
 * One 已設定 entry as a row of a cell list: pin, the 啟用 switch, titles, value, tags with the transform's status, and
 * 移除, which deletes every rule of the entry (a field's transform; a cell's transform and lock). A gone entry shows its keys
 * dim with the gone mark, selects nothing, and keeps its switch and 移除; the controls never select the row.
 */
@Component({
  selector: '[app-entry-row]',
  imports: [GoneMark, Icon, Tag],
  templateUrl: './entry-row.html',
  styleUrl: './entry-row.scss',
  host: {
    '[class.row]': 'exists()',
    '[class.sel]': 'selected()',
    '[class.gone-entry]': '!exists()',
    '(click)': 'select()',
  },
})
export class EntryRow {
  readonly entry = input.required<SettingEntry>();
  protected readonly store = inject(GameStore);

  protected readonly isCell = computed(() => this.entry().kind === 'cell');
  /** The cell's path, or for a field the path of its field with an empty row. */
  private readonly path = computed(() => {
    const e = this.entry(), [table = '', field = ''] = e.key.split('.');
    return this.isCell() ? e.key : cellPath(table, field, '');
  });
  protected readonly p = computed(() => pathParts(this.store.index(), this.path()));
  protected readonly exists = computed(() => (this.isCell() ? this.p().value !== undefined : !!this.p().fieldInfo));
  protected readonly selected = computed(() => {
    const s = this.store.selected(), key = this.entry().key;
    return this.exists() && (this.isCell() ? s?.cell === key : s?.field === key);
  });
  protected readonly tips = computed(() => pathTips(this.p(), this.path()));

  protected readonly status = computed(() => {
    const t = this.entry().transform;
    return t && transformStatus(t);
  });
  /** A field's transform tag, and a cell's tags: its field's when it exists, its enabled transform's, else its disabled one muted. */
  protected readonly tags = computed(() => {
    const e = this.entry(), s = this.status();
    if (!this.isCell()) return e.transform ? [{ kind: transformTag(e.transform, false), muted: !!s?.disabled }] : [];
    const shown = cellTags(e.key, this.p(), this.store.values()).map(kind => ({ kind, muted: false }));
    return e.transform && s?.disabled ? [...shown, { kind: transformTag(e.transform, true), muted: true }] : shown;
  });
  protected readonly locked = computed(() => (this.isCell() ? this.store.values()?.locks[this.entry().key] : undefined));
  protected readonly pinned = computed(() => this.store.pins().includes(this.entry().key));
  protected readonly pinTip = pinTip;
  protected readonly inParens = inParens;

  private target() {
    const e = this.entry();
    return e.kind === 'cell' ? { cell: e.key } : { field: e.key };
  }

  protected select() {
    if (this.exists()) this.store.select(this.target());
  }

  protected togglePin(event: Event) {
    event.stopPropagation();
    this.store.togglePin(this.entry().key);
  }

  protected setEnabled(event: Event, enabled: boolean) {
    event.stopPropagation();
    const done = enabled ? $localize`:toast|Toast after a transform is switched on:已啟用` : $localize`:toast|Toast after a transform is switched off:已停用`;
    void this.store.act(() => this.store.api('enable', { ...this.target(), enabled } satisfies EnableArgs), done);
  }

  protected remove(event: Event) {
    event.stopPropagation();
    const e = this.entry(), target = this.target(), locked = e.kind === 'cell' && Object.hasOwn(this.store.values()?.locks ?? {}, e.key);
    void this.store.act(async () => {
      if (e.transform) await this.store.api('transform', { ...target } satisfies TransformArgs);
      if (locked) await this.store.api('lock', { path: e.key, on: false } satisfies LockArgs);
    }, $localize`:toast|Toast after a configured entry's rules are deleted:已移除`);
  }
}
