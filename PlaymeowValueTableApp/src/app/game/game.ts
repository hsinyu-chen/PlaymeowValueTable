import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Header } from '../header/header';
import { LogTab } from '../log-tab/log-tab';
import { Panel } from '../panel/panel';
import { ScanTab } from '../scan-tab/scan-tab';
import { TitlesDialog } from '../titles-dialog/titles-dialog';
import { compatibilityText, engineText, listText } from '../texts';
import { ValuesTab } from '../values-tab/values-tab';
import { GameStore } from './game-store';

/** The tabs in their order. Scan comes first: it shows only matching cells, where the values tab shows every name at once. */
const TAB_IDS = ['scan', 'values', 'log'] as const;
type TabId = (typeof TAB_IDS)[number];
const TAB_KEY = 'tab';
const isTab = (s: string | null): s is TabId => TAB_IDS.some(t => t === s);

/** Everything for one connected game. The shell recreates it per game, which resets all per-game state. */
@Component({
  selector: 'app-game',
  imports: [Header, ValuesTab, ScanTab, LogTab, Panel, TitlesDialog],
  providers: [GameStore],
  templateUrl: './game.html',
  styleUrl: './game.scss',
})
export class Game {
  readonly game = input.required<string>();
  protected readonly store = inject(GameStore);

  protected readonly tabs: { id: TabId; label: string }[] = [
    { id: 'scan', label: $localize`掃描` },
    { id: 'values', label: $localize`值表` },
    { id: 'log', label: $localize`寫入紀錄` },
  ];
  /** The last tab used, kept across starts; Scan when there is none. */
  protected readonly tab = signal<TabId>((saved => (isTab(saved) ? saved : 'scan'))(localStorage.getItem(TAB_KEY)));

  /** Why the app and the game's mod cannot work together; null while they can or the mod has not answered yet. */
  protected readonly incompatible = computed(() => {
    const c = this.store.compatibility();
    return c && !c.ok ? compatibilityText(c) : null;
  });
  /** Why the mod left this game unpatched; null while it supports the game's engine or has not said yet. */
  protected readonly unsupported = computed(() => {
    const e = this.store.state()?.engine;
    return e && !e.supported ? engineText(e) : null;
  });
  /** Why nothing can be done with this game. */
  protected readonly blocked = computed(() => this.incompatible() ?? this.unsupported());

  protected readonly status = computed(() => {
    if (this.incompatible()) return { text: $localize`版本不相容`, kind: 'no' };
    if (this.unsupported()) return { text: $localize`不支援這款遊戲`, kind: 'no' };
    const error = this.store.stateError(), s = this.store.state();
    if (error) return { text: error, kind: 'no' };
    if (!s) return { text: $localize`連線中…`, kind: '' };
    // The engine installs its db on the title screen already, so ready does not mean a save is loaded.
    return s.ready ? { text: $localize`遊戲資料已就緒`, kind: 'ok' } : { text: $localize`遊戲資料載入中`, kind: 'warn' };
  });
  protected readonly namesMissing = computed(() => {
    const s = this.store.state();
    return !!s && s.ready && !s.names;
  });

  /** Data files a newer mod wrote, by name, or empty when there are none. */
  protected readonly newerFiles = computed(() => listText((this.store.state()?.newerDataFiles ?? []).map(f => f.file)));

  constructor() {
    effect(() => localStorage.setItem(TAB_KEY, this.tab()));
    // The shell recreates this view per game, so its store starts once, as with ngOnInit; a later value would find it started.
    let started = false;
    effect(() => {
      const game = this.game();
      if (started) return;
      started = true;
      untracked(() => this.store.start(game));
    });
  }
}
