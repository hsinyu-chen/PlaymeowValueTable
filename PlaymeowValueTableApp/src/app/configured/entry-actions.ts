import { Component, computed, inject, input } from '@angular/core';
import type { EnableArgs, LockArgs, TransformArgs } from '../../../shared/api';
import type { SettingEntry } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { Tag, transformTag } from '../tag/tag';
import { transformStatus } from '../texts';

/**
 * A 已設定 entry's state and actions: its transform's status with the 啟用 checkbox, and 移除, which deletes every rule of the
 * entry (a field's transform; a cell's transform and lock). They work on entries whose cell or field is gone, and clicking
 * them never selects the row.
 */
@Component({
  selector: 'app-entry-actions',
  imports: [Tag],
  templateUrl: './entry-actions.html',
  styleUrl: './entry-actions.scss',
})
export class EntryActions {
  readonly entry = input.required<SettingEntry>();
  private readonly store = inject(GameStore);

  protected readonly status = computed(() => {
    const t = this.entry().transform;
    return t && transformStatus(t);
  });
  /** A cell row shows its enabled transform's tag itself, so here a cell's shows only while disabled. */
  protected readonly tag = computed(() => {
    const e = this.entry(), s = this.status();
    return e.transform && (e.kind === 'field' || s?.disabled) ? transformTag(e.transform, e.kind === 'cell') : null;
  });

  private target() {
    const e = this.entry();
    return e.kind === 'cell' ? { cell: e.key } : { field: e.key };
  }

  protected async setEnabled(box: HTMLInputElement) {
    const enabled = box.checked;
    const done = enabled ? $localize`:toast|Toast after a transform is switched on:已啟用` : $localize`:toast|Toast after a transform is switched off:已停用`;
    // A failed write leaves the bound value unchanged, so Angular would not put the box back.
    if (!(await this.store.act(() => this.store.api('enable', { ...this.target(), enabled } satisfies EnableArgs), done))) box.checked = !enabled;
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
