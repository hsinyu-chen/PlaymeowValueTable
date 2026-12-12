import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { ERROR_TEXT } from '../../../shared/errors';
import { type NextCondition, type ScanHit, type ScanSession, type StartCondition, scanNext, scanStart } from '../../../shared/scan';
import { pathParts } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { ToastService } from '../toast';

const SHOWN_HITS = 300;

const START: [StartCondition, string][] = [['any', '全部數值'], ['eq', '等於']];
const NEXT: [NextCondition, string][] = [
  ['changed', '有變動'], ['unchanged', '沒變動'], ['inc', '增加'], ['dec', '減少'], ['eq', '等於'], ['incBy', '增加了'], ['decBy', '減少了'],
];

/** Client-owned scan: each step compares a fresh values snapshot with the session. */
@Component({
  selector: 'app-scan-tab',
  templateUrl: './scan-tab.html',
})
export class ScanTab {
  protected readonly store = inject(GameStore);
  private readonly toast = inject(ToastService);

  private readonly session = signal<ScanSession | null>(null);
  private readonly hits = signal<ScanHit[] | null>(null);
  protected readonly busy = signal(false);
  protected readonly x = signal('');
  protected readonly conditions = computed(() => (this.session() ? NEXT : START));
  protected readonly condition = linkedSignal<string>(() => this.conditions()[0][0]);

  protected readonly view = computed(() => {
    const hits = this.hits();
    if (!hits) return null;
    const idx = this.store.index();
    const shown = hits.slice(0, SHOWN_HITS).map(h => {
      const p = pathParts(idx, h.path);
      return { ...h, p, trend: h.current > h.previous ? 'up' : h.current < h.previous ? 'down' : '' };
    });
    const count = `剩 ${hits.length} 筆` + (hits.length > shown.length ? `（顯示前 ${shown.length}）` : '');
    return { shown, count };
  });

  protected start() {
    void this.run(scanStart, this.x().trim() ? 'eq' : 'any');
  }

  protected next() {
    void this.run(scanNext, this.condition());
  }

  protected clear() {
    this.session.set(null);
    this.hits.set(null);
  }

  private async run(step: typeof scanStart, condition: string) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const s = this.x().trim();
      const x = s === '' ? null : Number(s);
      const values = await this.store.loadValues();
      const result = step(this.session(), values, condition, x);
      this.session.set(result.session);
      if (result.error) {
        this.toast.error(ERROR_TEXT[result.error] ?? result.error);
        if (!result.session) this.hits.set(null);
        return;
      }
      this.hits.set(result.hits);
    } catch (e) {
      this.toast.error((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
