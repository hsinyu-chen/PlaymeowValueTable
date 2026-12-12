import { Component, type OnInit, computed, inject, input, signal } from '@angular/core';
import { Header } from '../header/header';
import { LogTab } from '../log-tab/log-tab';
import { Panel } from '../panel/panel';
import { ScanTab } from '../scan-tab/scan-tab';
import { TitlesDialog } from '../titles-dialog/titles-dialog';
import { compatibilityText, listText } from '../texts';
import { ValuesTab } from '../values-tab/values-tab';
import { GameStore } from './game-store';

type TabId = 'values' | 'scan' | 'log';

/** Everything for one connected game. The shell recreates it per game, which resets all per-game state. */
@Component({
  selector: 'app-game',
  imports: [Header, ValuesTab, ScanTab, LogTab, Panel, TitlesDialog],
  providers: [GameStore],
  templateUrl: './game.html',
  styleUrl: './game.scss',
})
export class Game implements OnInit {
  readonly game = input.required<string>();
  protected readonly store = inject(GameStore);

  protected readonly tabs: { id: TabId; label: string }[] = [
    { id: 'values', label: $localize`值表` },
    { id: 'scan', label: $localize`掃描` },
    { id: 'log', label: $localize`寫入紀錄` },
  ];
  protected readonly tab = signal<TabId>('values');

  /** Why the app and the game's mod cannot work together; null while they can or the mod has not answered yet. */
  protected readonly incompatible = computed(() => {
    const c = this.store.compatibility();
    return c && !c.ok ? compatibilityText(c) : null;
  });

  protected readonly status = computed(() => {
    if (this.incompatible()) return { text: $localize`版本不相容`, kind: 'no' };
    const error = this.store.stateError(), s = this.store.state();
    if (error) return { text: error, kind: 'no' };
    if (!s) return { text: $localize`連線中…`, kind: '' };
    // ready is set by Db.LoadByApp, which also runs at the title screen, so it does not mean a save is loaded.
    return s.ready ? { text: $localize`遊戲資料已就緒`, kind: 'ok' } : { text: $localize`等待讀檔或開新局`, kind: 'warn' };
  });
  protected readonly namesMissing = computed(() => {
    const s = this.store.state();
    return !!s && s.ready && !s.names;
  });

  /** Data files a newer mod wrote, by name, or empty when there are none. */
  protected readonly newerFiles = computed(() => listText((this.store.state()?.newerDataFiles ?? []).map(f => f.file)));

  ngOnInit() {
    this.store.start(this.game());
  }
}
