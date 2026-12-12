import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { ErrorBody, GameState, ReadyValues, Reply, Values } from '../../../shared/api';
import { ERROR_TEXT } from '../../../shared/errors';
import { buildIndex, settingEntries } from '../../../shared/values';
import { callGame } from '../tauri';
import { ToastService } from '../toast';

const STATE_POLL_MS = 3000;
const PINS_KEY = 'pins:';

/** Per-game state, provided by the game view: switching games destroys it with the view. */
@Injectable()
export class GameStore {
  private readonly toast = inject(ToastService);
  private game = '';
  private valuesSeq = 0;
  private stateInFlight = false;

  readonly state = signal<GameState | null>(null);
  readonly stateError = signal<string | null>(null);
  readonly values = signal<ReadyValues | null>(null);
  readonly index = computed(() => buildIndex(this.values()));
  readonly settings = computed(() => settingEntries(this.values(), this.index()));
  /** Selecting the same cell again notifies again, so views that follow the selection (the grid's table) return to it. */
  readonly selected = signal<string | null>(null, { equal: () => false });
  /** Pinned cell paths in pin order, kept across app restarts. */
  readonly pins = signal<readonly string[]>([]);

  constructor() {
    const timer = setInterval(() => void this.refreshState(), STATE_POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  start(game: string) {
    this.game = game;
    this.pins.set(JSON.parse(localStorage.getItem(this.pinsKey()) ?? '[]') as string[]);
    void this.refreshState();
  }

  togglePin(path: string) {
    const pins = this.pins();
    this.pins.set(pins.includes(path) ? pins.filter(p => p !== path) : [...pins, path]);
    localStorage.setItem(this.pinsKey(), JSON.stringify(this.pins()));
  }

  // Keyed by process name, not the pipe id: the pid suffix changes on every launch.
  private pinsKey() {
    return PINS_KEY + this.game.replace(/-\d+$/, '');
  }

  async api<T>(op: string, args?: object): Promise<T> {
    let line: string;
    try {
      line = await callGame(this.game, JSON.stringify({ op, args: args ?? {} }));
    } catch (e) {
      throw new Error(ERROR_TEXT[String(e)] ?? '連不上遊戲：' + e);
    }
    const reply = JSON.parse(line) as Reply<T>;
    if (reply.status >= 400) {
      const { error: code, message } = (reply.body as Partial<ErrorBody> | null) ?? {};
      const text = (code && ERROR_TEXT[code]) || code || '錯誤 ' + reply.status;
      throw new Error(message ? `${text}：${message}` : text);
    }
    return reply.body as T;
  }

  /** Fetches a snapshot; only the newest request may replace the stored values. */
  async loadValues(): Promise<Values> {
    const seq = ++this.valuesSeq;
    const v = await this.api<Values>('values');
    if (seq === this.valuesSeq) this.values.set(v.ready ? v : null);
    return v;
  }

  select(path: string) {
    if (path) this.selected.set(path);
  }

  /** Runs a write, reports it, then reloads the values. Resolves to whether the write succeeded. */
  async act(write: () => Promise<unknown>, done: string): Promise<boolean> {
    try {
      await write();
    } catch (e) {
      this.toast.error((e as Error).message);
      return false;
    }
    this.toast.ok(done);
    await this.loadValues().catch(e => this.toast.error((e as Error).message));
    return true;
  }

  private async refreshState() {
    if (!this.game || this.stateInFlight) return;
    this.stateInFlight = true;
    try {
      const s = await this.api<GameState>('state');
      this.state.set(s);
      this.stateError.set(null);
      const v = this.values();
      if (s.ready && (!v || v.epoch !== s.epoch || v.revision !== s.revision)) await this.loadValues();
    } catch (e) {
      this.stateError.set((e as Error).message);
    } finally {
      this.stateInFlight = false;
    }
  }
}
