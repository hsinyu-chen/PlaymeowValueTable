import { Component, computed, inject, linkedSignal, resource, signal, untracked } from '@angular/core';
import type { LockArgs, SetArgs, Sources, Transform, TransformArgs } from '../../../shared/api';
import {
  ABSOLUTE_SOURCE, type TransformEdit, type ValueIndex, cellPath, describeSource, fieldKey, governingTransform, pathParts, savedTransform,
  startingExcluded, targetField, transformArgs, transformInactive,
} from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { Icon } from '../icon/icon';
import { TAGS } from '../tag/tag';
import { TRANSFORM_NAME, inParens, inactiveText, pinTip, sourceText, transformStatus, withDetail } from '../texts';
import { ToastService } from '../toast';

type Effect = 'multiplier' | 'script';

/**
 * The selection: a field with its field transform, or a cell with set value, lock and its cell transform (a multiplier or a
 * script behind one source checklist). A cell without a transform of its own shows the one that acts on it; editing there
 * creates the cell's own. Inputs are drafts: a refresh never replaces them; they reset when the selection changes, after
 * this panel's own write, or when the saved transform itself changes.
 */
@Component({
  selector: 'app-panel',
  imports: [Icon],
  templateUrl: './panel.html',
  styleUrl: './panel.scss',
})
export class Panel {
  private readonly store = inject(GameStore);
  private readonly toast = inject(ToastService);

  protected readonly target = this.store.selected;
  /** The selected cell; null when a field is selected. */
  protected readonly path = computed(() => this.target()?.cell ?? null);
  protected readonly field = computed(() => {
    const t = this.target();
    return t ? targetField(t) : null;
  });
  /** The selected field key or cell path. */
  protected readonly key = computed(() => this.path() ?? this.field());
  protected readonly parts = computed(() => {
    const field = this.field();
    if (!field || !this.store.values()) return null;
    const [table = '', name = ''] = field.split('.');
    return pathParts(this.store.index(), this.path() ?? cellPath(table, name, ''));
  });
  protected readonly lockedValue = computed(() => {
    const path = this.path();
    return path ? this.store.values()?.locks[path] : undefined;
  });
  /** The transform the selection itself has saved. */
  protected readonly transform = computed(() => {
    const t = this.target(), values = this.store.values();
    return t && values ? savedTransform(values, t) : null;
  });
  protected readonly sectionName = computed(() => TRANSFORM_NAME[this.path() ? 'cell' : 'field']);
  /** For a field, how many of its cells have an enabled cell transform of their own, which its field transform does not reach. */
  protected readonly ownCells = computed(() => {
    const field = this.path() ? null : this.field();
    return field ? Object.entries(this.store.values()?.cellTransforms ?? {}).filter(([p, t]) => t.enabled && fieldKey(p) === field).length : 0;
  });
  protected readonly engineError = computed(() => this.store.state()?.scriptEngineError ?? null);
  protected readonly disabled = computed(() => this.transform()?.enabled === false);
  /**
   * Why the transform acts on no write, unless it is disabled, which the header and its note say, or the engine failure,
   * which the script section reports itself.
   */
  protected readonly inactive = computed(() => {
    const t = this.transform(), i = t && transformInactive(t);
    return i && i.cause !== 'disabled' && !(i.cause === 'script' && i.reason === this.engineError()) ? inactiveText(i) : null;
  });

  /**
   * The section header's state, readable while the section is closed: the selection's own transform when it acts; else, for a
   * cell, the transform that acts on it, after the cell's own disabled one.
   */
  protected readonly header = computed(() => {
    const own = this.transform(), path = this.path(), values = this.store.values();
    const acting = path && values ? governingTransform(values, path) : null;
    if (own && (own.enabled || !path)) return { text: summary(own), bad: transformStatus(own).bad };
    const applies = acting && $localize`目前套用：${TRANSFORM_NAME.field}:name:（${summary(acting.transform)}:summary:）`;
    const bad = !!acting && transformStatus(acting.transform).bad;
    if (own) return { text: applies ? $localize`${summary(own)}:own:；${applies}:applies:` : summary(own), bad };
    return { text: applies ?? $localize`未設定`, bad };
  });
  /** The section starts open when the selection has its own transform; the user's toggle lasts until the selection or the effect changes. */
  private readonly sectionKey = computed(() => {
    const t = this.transform();
    return `${this.key()}|${t ? (t.script ? 'script' : 'multiplier') : ''}`;
  });
  protected readonly open = linkedSignal({ source: this.sectionKey, computation: () => untracked(() => !!this.transform()) });
  protected readonly pinned = computed(() => {
    const path = this.path();
    return !!path && this.store.pins().includes(path);
  });
  protected readonly pinTip = pinTip;
  protected readonly inParens = inParens;

  /** Bumped after this panel's own successful write, to reset the drafts. */
  private readonly written = signal(0);
  private readonly draftKey = computed(() => `${this.key()}|${this.written()}`);
  /** The saved setting without the script's run counters, so a failing script does not reset what is being typed. */
  private readonly savedKey = computed(() => {
    const t = this.transform();
    return `${this.draftKey()}|${JSON.stringify(t && [t.excluded, t.multiplier, t.script?.source])}`;
  });

  protected readonly valueDraft = linkedSignal({
    source: this.draftKey,
    computation: () => untracked(() => this.parts()?.value ?? ''),
  });
  protected readonly effectDraft = linkedSignal<string, Effect>({
    source: this.savedKey,
    computation: () => untracked(() => (this.transform()?.script ? 'script' : 'multiplier')),
  });
  protected readonly incDraft = linkedSignal({ source: this.savedKey, computation: () => untracked(() => text(this.transform()?.multiplier?.inc)) });
  protected readonly decDraft = linkedSignal({ source: this.savedKey, computation: () => untracked(() => text(this.transform()?.multiplier?.dec)) });
  protected readonly scriptDraft = linkedSignal({ source: this.savedKey, computation: () => untracked(() => this.transform()?.script?.source ?? '') });
  protected readonly excludedDraft = linkedSignal({
    source: this.savedKey,
    computation: () => untracked(() => {
      const t = this.target(), values = this.store.values();
      return t && values ? startingExcluded(values, t) : new Set<string>();
    }),
  });

  protected readonly sources = resource({
    params: () => (this.parts()?.fieldInfo?.numeric ? this.field() ?? undefined : undefined),
    loader: async ({ params: field }) => ({ field, ...(await this.store.api<Sources>('sources', { field })) }),
  });
  /** The selected field's source list, once loaded. */
  protected readonly loadedSources = computed(() => {
    const s = this.sources.hasValue() ? this.sources.value() : undefined;
    return s?.field === this.field() ? s : undefined;
  });

  /** The checklist: the relative sources, plus "absolute" for a script, which also acts on resets and recomputations. */
  protected readonly checkRows = computed(() => {
    const s = this.loadedSources();
    if (!s) return [];
    const idx = this.store.index();
    const rows: { key: string; text: string; count: number | null }[] = s.relative.map(r => ({ key: r.key, text: keyText(idx, r.key), count: r.count }));
    if (this.effectDraft() === 'script')
      rows.push({ key: ABSOLUTE_SOURCE, text: keyText(idx, ABSOLUTE_SOURCE), count: s.indexed ? s.absolute : null });
    return rows;
  });
  protected readonly appliedCount = computed(() => this.checkRows().filter(r => !this.excludedDraft().has(r.key)).length);

  /** Every source key a script on this field can see, for copying into `source == "…"`. */
  protected readonly scriptSources = computed(() => {
    const s = this.loadedSources();
    const idx = this.store.index();
    const rows = s?.relative.map(r => ({ key: r.key, text: keyText(idx, r.key) })) ?? [];
    return s?.absolute ? [...rows, { key: ABSOLUTE_SOURCE, text: keyText(idx, ABSOLUTE_SOURCE) }] : rows;
  });

  protected togglePin() {
    const path = this.path();
    if (path) this.store.togglePin(path);
  }

  protected setValue() {
    const path = this.path();
    if (path) void this.write(() => this.store.api('set', { path, value: this.valueDraft().trim(), client: 'app' } satisfies SetArgs), $localize`已寫入`);
  }

  protected async setLock(box: HTMLInputElement) {
    const path = this.path(), on = box.checked;
    if (!path) return;
    // A failed write leaves the bound value unchanged, so Angular would not put the box back.
    if (!(await this.write(() => this.store.api('lock', { path, on } satisfies LockArgs), on ? $localize`已鎖定` : $localize`已解除鎖定`)))
      box.checked = this.lockedValue() !== undefined;
  }

  protected toggleSource(key: string, applied: boolean) {
    this.excludedDraft.update(set => {
      const next = new Set(set);
      if (applied) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  protected save() {
    const target = this.target(), values = this.store.values();
    if (!target || !values) return;
    let edit: TransformEdit, done: string;
    if (this.effectDraft() === 'multiplier') {
      const inc = number(this.incDraft()), dec = number(this.decDraft());
      if ([inc, dec].some(v => v !== null && !Number.isFinite(v))) {
        this.toast.error($localize`倍率要是數字`);
        return;
      }
      edit = { effect: 'multiplier', inc, dec };
      done = inc === null && dec === null ? this.cleared() : $localize`倍率已儲存`;
    } else {
      const source = this.scriptDraft().trim();
      edit = { effect: 'script', source };
      done = source ? $localize`腳本已儲存` : this.cleared();
    }
    const args = transformArgs(values, target, edit, this.excludedDraft(), this.loadedSources());
    void this.write(() => this.store.api('transform', args), done);
  }

  protected clear() {
    const target = this.target();
    if (target) void this.write(() => this.store.api('transform', { ...target } satisfies TransformArgs), this.cleared());
  }

  protected async copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.ok($localize`已複製 ${text}:text:`);
    } catch {
      this.toast.error($localize`無法複製，請手動選取`);
    }
  }

  private cleared() {
    return $localize`${this.sectionName()}:name:已清除`;
  }

  private async write(call: () => Promise<unknown>, done: string) {
    const key = this.key();
    const ok = await this.store.act(call, done);
    // Only reset drafts of the selection written: the user may have moved on and be typing elsewhere.
    if (ok && this.key() === key) this.written.update(n => n + 1);
    return ok;
  }
}

/** A transform in a few words: its effect and state. */
const summary = (t: Transform) => {
  const s = transformStatus(t);
  return withDetail(TAGS[s.kind].label, s.text);
};
const keyText = (idx: ValueIndex, key: string) => sourceText(describeSource(idx, key));
const text = (v: number | null | undefined) => (v == null ? '' : String(v));
const number = (s: string) => (s.trim() === '' ? null : Number(s.trim()));
