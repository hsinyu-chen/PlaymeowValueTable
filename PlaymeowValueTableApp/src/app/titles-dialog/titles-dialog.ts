import { Component, type ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { type TitleScope, buildTitleFile, gameTitles, parseTitleFile, titleBatches } from '../../../shared/titles';
import { GameStore } from '../game/game-store';
import { titleFileErrorText, withDetail } from '../texts';
import { ToastService } from '../toast';

/** 值表名稱翻譯: export the game's titles for translating, import translations, and choose translated or original display. */
@Component({
  selector: 'app-titles-dialog',
  templateUrl: './titles-dialog.html',
  styleUrl: './titles-dialog.scss',
})
export class TitlesDialog {
  protected readonly store = inject(GameStore);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly scope = signal<TitleScope>('untranslated');
  protected readonly numericOnly = signal(true);
  protected readonly text = signal('');
  protected readonly progress = signal<{ done: number; total: number } | null>(null);

  protected readonly counts = computed(() => {
    const v = this.store.loaded();
    if (!v) return null;
    const all = gameTitles(v);
    return { total: all.length, translated: all.filter(t => Object.hasOwn(v.titles, t)).length };
  });

  /** The pasted file against this game, or why it cannot be imported. */
  protected readonly preview = computed(() => {
    const v = this.store.loaded(), text = this.text().trim();
    if (!v || !text) return null;
    let doc: unknown;
    try {
      doc = JSON.parse(text);
    } catch {
      return { error: $localize`內容不是 JSON，請貼上完整的值表名稱翻譯檔` };
    }
    const r = parseTitleFile(doc, v);
    return 'error' in r ? { error: titleFileErrorText(r) } : { plan: r, batches: titleBatches(r.entries) };
  });

  protected open() {
    this.dialog().nativeElement.showModal();
  }

  protected close() {
    this.dialog().nativeElement.close();
  }

  protected async copy() {
    const v = this.store.loaded();
    if (!v) return;
    const file = buildTitleFile(v, this.store.state()?.game ?? '', { scope: this.scope(), numericOnly: this.numericOnly() });
    const n = Object.keys(file.titles).length;
    try {
      await navigator.clipboard.writeText(JSON.stringify(file, null, 2));
      this.toast.ok($localize`已複製 ${n}:count: 個名稱`);
    } catch {
      this.toast.error($localize`無法複製到剪貼簿`);
    }
  }

  protected async import() {
    const p = this.preview();
    if (!p?.batches?.length || this.progress()) return;
    const total = p.batches.length;
    this.progress.set({ done: 0, total });
    try {
      for (const [i, entries] of p.batches.entries()) {
        await this.store.api('titles', { entries });
        this.progress.set({ done: i + 1, total });
      }
      this.text.set('');
      this.toast.ok($localize`已匯入：套用 ${p.plan.apply}:applied: 個、刪除 ${p.plan.deletions}:deleted: 個`);
    } catch (e) {
      const done = this.progress()?.done ?? 0;
      this.toast.error(withDetail($localize`匯入中斷（已完成 ${done}:done: / ${total}:total: 批）`, (e as Error).message));
    } finally {
      this.progress.set(null);
      await this.store.loadValues().catch(e => this.toast.error((e as Error).message));
    }
  }
}
