import { Injectable, computed, signal } from '@angular/core';
import { listGames } from './tauri';

const REMEMBERED = 'game';
const POLL_MS = 2000;

/** The running games and which one the app talks to. */
@Injectable({ providedIn: 'root' })
export class GamesService {
  readonly games = signal<string[]>([]);
  private readonly chosen = signal<string | null>(sessionStorage.getItem(REMEMBERED));

  /** The connected game: the chosen one while it runs, otherwise none. */
  readonly game = computed(() => {
    const g = this.chosen();
    return g !== null && this.games().includes(g) ? g : null;
  });

  constructor() {
    void this.refresh();
    setInterval(() => void this.refresh(), POLL_MS);
  }

  choose(game: string) {
    this.chosen.set(game);
    sessionStorage.setItem(REMEMBERED, game);
  }

  private async refresh() {
    const list = (await listGames().catch(() => [] as string[])).sort();
    if (list.join('\n') !== this.games().join('\n')) this.games.set(list);
    const chosen = this.chosen();
    if (chosen !== null && list.includes(chosen)) return;
    // A restarted game comes back under a new pid: follow it by process name.
    const restarted = chosen === null ? undefined : list.find(g => processName(g) === processName(chosen));
    const pick = restarted ?? (list.length === 1 ? list[0] : undefined);
    if (pick !== undefined) this.choose(pick);
  }
}

const processName = (game: string) => game.replace(/-\d+$/, '');

/** "CaoCaosAmbition-1234" → "CaoCaosAmbition（PID 1234）". */
export function gameLabel(game: string) {
  const m = /^(.*)-(\d+)$/.exec(game);
  return m ? $localize`${m[1]}:process:（PID ${m[2]}:pid:）` : game;
}
