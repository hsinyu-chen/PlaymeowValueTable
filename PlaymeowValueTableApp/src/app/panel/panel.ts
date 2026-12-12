import { Component, computed, inject, linkedSignal, resource, signal, untracked } from '@angular/core';
import type { Sources, TransformArgs } from '../../../shared/api';
import { ABSOLUTE_SOURCE, fieldKey, pathParts, sourceText, transformInactive, transformStatus } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { TAGS } from '../tag/tag';
import { ToastService } from '../toast';

type Effect = 'multiplier' | 'script';

/**
 * The selected cell: set value, lock, and the field's one transform (a multiplier or a script behind one source checklist).
 * Inputs are drafts: a refresh never replaces them; they reset when the selection changes,
 * after this panel's own write, or when the saved transform itself changes.
 */
@Component({
  selector: 'app-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.scss',
})
export class Panel {
  private readonly store = inject(GameStore);
  private readonly toast = inject(ToastService);

  protected readonly path = this.store.selected;
  protected readonly parts = computed(() => {
    const path = this.path();
    return path && this.store.values() ? pathParts(this.store.index(), path) : null;
  });
  protected readonly field = computed(() => {
    const path = this.path();
    return path ? fieldKey(path) : null;
  });
  protected readonly lockedValue = computed(() => {
    const path = this.path();
    return path ? this.store.values()?.locks[path] : undefined;
  });
  protected readonly transform = computed(() => {
    const field = this.field();
    return (field && this.store.values()?.transforms[field]) || null;
  });
  protected readonly inactive = computed(() => {
    const t = this.transform();
    return t && transformInactive(t);
  });
  protected readonly engineError = computed(() => this.store.state()?.scriptEngineError ?? null);

  /** The section header's state, readable while the section is closed. */
  protected readonly header = computed(() => {
    const t = this.transform();
    if (!t) return { text: '未設定', bad: false };
    const s = transformStatus(t);
    return { text: `${TAGS[s.kind].label}：${s.text}`, bad: s.bad };
  });
  /** The section starts open when the field has a transform; the user's toggle lasts until the selection or the effect changes. */
  private readonly sectionKey = computed(() => {
    const t = this.transform();
    return `${this.field()}|${t ? (t.script ? 'script' : 'multiplier') : ''}`;
  });
  protected readonly open = linkedSignal({ source: this.sectionKey, computation: () => untracked(() => !!this.transform()) });
  protected readonly pinned = computed(() => {
    const path = this.path();
    return !!path && this.store.pins().includes(path);
  });

  /** Bumped after this panel's own successful write, to reset the drafts. */
  private readonly written = signal(0);
  private readonly cellKey = computed(() => `${this.path()}|${this.written()}`);
  /** The saved setting without the script's run counters, so a failing script does not reset what is being typed. */
  private readonly savedKey = computed(() => {
    const t = this.transform();
    return `${this.cellKey()}|${JSON.stringify(t && [t.excluded, t.multiplier, t.script?.source])}`;
  });

  protected readonly valueDraft = linkedSignal({
    source: this.cellKey,
    computation: () => untracked(() => this.parts()?.value ?? ''),
  });
  protected readonly effectDraft = linkedSignal<string, Effect>({
    source: this.savedKey,
    computation: () => untracked(() => (this.transform()?.script ? 'script' : 'multiplier')),
  });
  protected readonly incDraft = linkedSignal({ source: this.savedKey, computation: () => untracked(() => text(this.transform()?.multiplier?.inc)) });
  protected readonly decDraft = linkedSignal({ source: this.savedKey, computation: () => untracked(() => text(this.transform()?.multiplier?.dec)) });
  protected readonly scriptDraft = linkedSignal({ source: this.savedKey, computation: () => untracked(() => this.transform()?.script?.source ?? '') });
  /** Without a saved script, "absolute" starts excluded: a new script acts on relative writes only, and a multiplier never acts on "absolute". */
  protected readonly excludedDraft = linkedSignal({
    source: this.savedKey,
    computation: () => untracked(() => {
      const t = this.transform();
      const set = new Set(t?.excluded);
      if (!t?.script) set.add(ABSOLUTE_SOURCE);
      return set;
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
    const rows: { key: string; text: string; count: number | null }[] = s.relative.map(r => ({ key: r.key, text: sourceText(idx, r.key), count: r.count }));
    if (this.effectDraft() === 'script')
      rows.push({ key: ABSOLUTE_SOURCE, text: sourceText(idx, ABSOLUTE_SOURCE), count: s.indexed ? s.absolute : null });
    return rows;
  });
  protected readonly appliedCount = computed(() => this.checkRows().filter(r => !this.excludedDraft().has(r.key)).length);

  /** Every source key a script on this field can see, for copying into `source == "…"`. */
  protected readonly scriptSources = computed(() => {
    const s = this.loadedSources();
    const idx = this.store.index();
    const rows = s?.relative.map(r => ({ key: r.key, text: sourceText(idx, r.key) })) ?? [];
    return s?.absolute ? [...rows, { key: ABSOLUTE_SOURCE, text: sourceText(idx, ABSOLUTE_SOURCE) }] : rows;
  });

  protected togglePin() {
    const path = this.path();
    if (path) this.store.togglePin(path);
  }

  protected setValue() {
    const path = this.path();
    if (path) void this.write(() => this.store.api('set', { path, value: this.valueDraft().trim() }), '已寫入');
  }

  protected async setLock(box: HTMLInputElement) {
    const path = this.path(), on = box.checked;
    if (!path) return;
    // A failed write leaves the bound value unchanged, so Angular would not put the box back.
    if (!(await this.write(() => this.store.api('lock', { path, on }), on ? '已鎖定' : '已解除鎖定')))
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
    const field = this.field();
    if (!field) return;
    const excluded = this.excludedToSave();
    let args: TransformArgs, done: string;
    if (this.effectDraft() === 'multiplier') {
      const inc = number(this.incDraft()), dec = number(this.decDraft());
      if ([inc, dec].some(v => v !== null && !Number.isFinite(v))) {
        this.toast.error('倍率要是數字');
        return;
      }
      args = { field, excluded: excluded.filter(k => k !== ABSOLUTE_SOURCE), multiplier: { inc, dec } };
      done = inc === null && dec === null ? CLEARED : '倍率已儲存';
    } else {
      const script = this.scriptDraft().trim();
      args = { field, excluded, script };
      done = script ? '腳本已儲存' : CLEARED;
    }
    void this.write(() => this.store.api('transform', args), done);
  }

  protected clear() {
    const field = this.field();
    if (field) void this.write(() => this.store.api('transform', { field } satisfies TransformArgs), CLEARED);
  }

  /** The draft's exclusions over the listed sources; without this field's relative list the saved relative exclusions stay. */
  private excludedToSave(): string[] {
    const s = this.loadedSources(), draft = this.excludedDraft();
    const relative = s?.relative.length
      ? s.relative.map(r => r.key).filter(k => draft.has(k))
      : (this.transform()?.excluded ?? []).filter(k => k !== ABSOLUTE_SOURCE);
    return draft.has(ABSOLUTE_SOURCE) ? [...relative, ABSOLUTE_SOURCE] : relative;
  }

  protected async copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.ok('已複製 ' + text);
    } catch {
      this.toast.error('無法複製，請手動選取');
    }
  }

  private async write(call: () => Promise<unknown>, done: string) {
    const path = this.path();
    const ok = await this.store.act(call, done);
    // Only reset drafts of the cell written: the user may have moved on and be typing elsewhere.
    if (ok && this.path() === path) this.written.update(n => n + 1);
    return ok;
  }
}

const CLEARED = '整欄設定已清除';
const text = (v: number | null | undefined) => (v == null ? '' : String(v));
const number = (s: string) => (s.trim() === '' ? null : Number(s.trim()));
