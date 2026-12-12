import { Component, computed, inject, linkedSignal, resource, signal, untracked } from '@angular/core';
import type { Rule, Sources } from '../../../shared/api';
import { ABSOLUTE_SOURCE, fieldKey, pathParts, scriptStatus, sourceText } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { ToastService } from '../toast';

const NO_RULE: Rule = { inc: null, dec: null, excluded: [] };

/**
 * The selected cell: set value, lock, and the field's multiplier or script.
 * Inputs are drafts: a refresh never replaces them; they reset when the selection changes,
 * after this panel's own write, or when the saved rule or script itself changes.
 * A field has a multiplier or a script: each section is locked while the other exists, but its clear button never is.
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
  protected readonly rule = computed(() => {
    const field = this.field();
    return (field && this.store.values()?.rules[field]) || NO_RULE;
  });
  protected readonly hasRule = computed(() => this.rule() !== NO_RULE);
  protected readonly script = computed(() => {
    const field = this.field();
    return (field && this.store.values()?.scripts[field]) || null;
  });
  protected readonly engineError = computed(() => this.store.state()?.scriptEngineError ?? null);

  /** The one-line state on each section's header, readable while the section is closed. */
  protected readonly ruleStatus = computed(() => {
    if (this.script()) return '已有腳本';
    if (!this.hasRule()) return '未設定';
    const r = this.rule();
    return `增加 ×${r.inc ?? '不變'}、減少 ×${r.dec ?? '不變'}` + (r.excluded.length ? `、排除 ${r.excluded.length} 個來源` : '');
  });
  protected readonly scriptHeader = computed(() => {
    const s = this.script();
    if (s) return scriptStatus(s);
    return { text: this.hasRule() ? '已設倍率' : '未設定', bad: false };
  });
  /** A section starts open when it holds a setting; the user's toggle lasts until the selection or the setting changes. */
  private readonly sectionKey = computed(() => `${this.field()}|${this.hasRule()}|${!!this.script()}`);
  protected readonly ruleOpen = linkedSignal({ source: this.sectionKey, computation: () => untracked(() => this.hasRule()) });
  protected readonly scriptOpen = linkedSignal({ source: this.sectionKey, computation: () => untracked(() => !!this.script()) });
  protected readonly pinned = computed(() => {
    const path = this.path();
    return !!path && this.store.pins().includes(path);
  });

  /** Bumped after this panel's own successful write, to reset the drafts. */
  private readonly written = signal(0);
  private readonly cellKey = computed(() => `${this.path()}|${this.written()}`);
  private readonly ruleKey = computed(() => `${this.cellKey()}|${JSON.stringify(this.rule())}`);

  protected readonly valueDraft = linkedSignal({
    source: this.cellKey,
    computation: () => untracked(() => this.parts()?.value ?? ''),
  });
  protected readonly incDraft = linkedSignal({ source: this.ruleKey, computation: () => untracked(() => text(this.rule().inc)) });
  protected readonly decDraft = linkedSignal({ source: this.ruleKey, computation: () => untracked(() => text(this.rule().dec)) });
  protected readonly excludedDraft = linkedSignal({
    source: this.ruleKey,
    computation: () => new Set(untracked(() => this.rule().excluded)),
  });
  private readonly scriptKey = computed(() => `${this.cellKey()}|${this.script()?.source ?? ''}`);
  protected readonly scriptDraft = linkedSignal({ source: this.scriptKey, computation: () => untracked(() => this.script()?.source ?? '') });

  protected readonly sources = resource({
    params: () => (this.parts()?.fieldInfo?.numeric ? this.field() ?? undefined : undefined),
    loader: async ({ params: field }) => ({ field, ...(await this.store.api<Sources>('sources', { field })) }),
  });

  protected readonly sourceRows = computed(() => {
    const s = this.sources.hasValue() ? this.sources.value() : undefined;
    const idx = this.store.index();
    return s?.relative.map(r => ({ key: r.key, text: sourceText(idx, r.key), count: r.count })) ?? [];
  });
  protected readonly appliedCount = computed(() => this.sourceRows().filter(r => !this.excludedDraft().has(r.key)).length);

  /** Every source key a script on this field can see, including "absolute" for resets and recomputations. */
  protected readonly scriptSources = computed(() => {
    const s = this.sources.hasValue() ? this.sources.value() : undefined;
    const rows = this.sourceRows();
    const absolute = { key: ABSOLUTE_SOURCE, text: sourceText(this.store.index(), ABSOLUTE_SOURCE), count: s?.absolute ?? 0 };
    return absolute.count ? [...rows, absolute] : rows;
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

  protected saveRule() {
    const field = this.field();
    if (!field) return;
    const inc = number(this.incDraft()), dec = number(this.decDraft());
    if ([inc, dec].some(v => v !== null && !Number.isFinite(v))) {
      this.toast.error('倍率要是數字');
      return;
    }
    const s = this.sources.hasValue() ? this.sources.value() : undefined;
    // Without this field's source list on screen, keep whatever exclusions the rule already has.
    const excluded = s?.field === field && s.relative.length
      ? s.relative.map(r => r.key).filter(k => this.excludedDraft().has(k))
      : this.rule().excluded;
    void this.write(() => this.store.api('rule', { field, inc, dec, excluded }), '倍率已儲存');
  }

  protected clearRule() {
    const field = this.field();
    if (field) void this.write(() => this.store.api('rule', { field, inc: null, dec: null, excluded: [] }), '倍率已清除');
  }

  protected saveScript() {
    const field = this.field(), script = this.scriptDraft().trim();
    if (field) void this.write(() => this.store.api('script', { field, script }), script ? '腳本已儲存' : '腳本已清除');
  }

  protected clearScript() {
    const field = this.field();
    if (field) void this.write(() => this.store.api('script', { field, script: '' }), '腳本已清除');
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

const text = (v: number | null) => (v === null ? '' : String(v));
const number = (s: string) => (s.trim() === '' ? null : Number(s.trim()));
