import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { type NextCondition, type ScanHit, type ScanSession, type StartCondition, scanNext, scanStart } from '../../../shared/scan';
import { pathParts } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { ERROR_TEXT } from '../texts';
import { ToastService } from '../toast';

const SHOWN_HITS = 300;

const START: [StartCondition, string][] = [['any', $localize`全部數值`], ['eq', $localize`等於`]];
const NEXT: [NextCondition, string][] = [
  ['changed', $localize`有變動`], ['unchanged', $localize`沒變動`], ['inc', $localize`增加`], ['dec', $localize`減少`],
  ['eq', $localize`等於`], ['incBy', $localize`增加了`], ['decBy', $localize`減少了`],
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
    const count = $localize`剩 ${hits.length}:left: 筆` + (hits.length > shown.length ? $localize`（顯示前 ${shown.length}:shown:）` : '');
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
        this.toast.error(ERROR_TEXT[result.error]);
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
