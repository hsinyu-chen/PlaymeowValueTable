import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import type { LogEntry, LogReply } from '../../../shared/api';
import { describeLogSource, logMatches, pathParts } from '../../../shared/values';
import { GameStore } from '../game/game-store';
import { Tag } from '../tag/tag';
import { sourceText } from '../texts';

const POLL_MS = 1000;
const KEPT = 500;

@Component({
  selector: 'app-log-tab',
  imports: [Tag],
  templateUrl: './log-tab.html',
})
export class LogTab {
  protected readonly store = inject(GameStore);

  protected readonly query = signal('');
  protected readonly paused = signal(false);
  private readonly entries = signal<LogEntry[]>([]);
  private since = 0;
  private polling = false;

  protected readonly view = computed(() => {
    const idx = this.store.index(), query = this.query();
    return this.entries().flatMap(e => {
      const p = pathParts(idx, e.path);
      const source = sourceText(describeLogSource(idx, e));
      if (!logMatches(query, p, e.path, source)) return [];
      const delta = Number(e.new) - Number(e.old);
      return [{ e, p, source, trend: delta > 0 ? 'up' : delta < 0 ? 'down' : '' }];
    });
  });

  constructor() {
    const timer = setInterval(() => void this.poll(), POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected clear() {
    this.entries.set([]);
  }

  // One poll at a time: two polls with the same cursor would add the same entries twice.
  private async poll() {
    if (this.paused() || this.polling || !this.store.values()) return;
    this.polling = true;
    try {
      const reply = await this.store.api<LogReply>('log', { since: this.since });
      if (reply.last < this.since) this.since = 0;
      if (!reply.entries.length) return;
      this.since = reply.entries[0].seq;
      this.entries.update(old => reply.entries.concat(old).slice(0, KEPT));
    } catch {
      // The status pill already reports a game that does not answer.
    } finally {
      this.polling = false;
    }
  }
}
