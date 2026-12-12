import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { ErrorBody, GameState, PinArgs, ReadyValues, Reply, Values } from '../../../shared/api';
import { type Compatibility, checkHello } from '../../../shared/compat';
import { errorText } from '../../../shared/errors';
import { translateValues } from '../../../shared/titles';
import { buildIndex, pathParts, settingEntries } from '../../../shared/values';
import { callGame } from '../tauri';
import { ERROR_TEXT, compatibilityText } from '../texts';
import { ToastService } from '../toast';

const STATE_POLL_MS = 3000;
/** localStorage key prefix of pins kept by the app; they move into the mod on the first connection that has the key. */
const LOCAL_PINS_KEY = 'pins:';
const SHOW_TRANSLATED_KEY = 'showTranslatedTitles';

/** Per-game state, provided by the game view: switching games destroys it with the view. */
@Injectable()
export class GameStore {
  private readonly toast = inject(ToastService);
  private game = '';
  private valuesSeq = 0;
  private stateInFlight = false;
  private pinsMoveDue = false;
  /** The `hello` in flight, shared by every request that waits for it. */
  private checking: Promise<void> | null = null;

  /** The mod's answer to `hello`; null until it gave one. Nothing but `hello` is sent until it says ok. */
  readonly compatibility = signal<Compatibility | null>(null);
  readonly state = signal<GameState | null>(null);
  readonly stateError = signal<string | null>(null);
  /** The values as the mod sent them, with the game's own titles. */
  readonly loaded = signal<ReadyValues | null>(null);
  /** Whether views show translated titles; an app-wide display preference. */
  readonly showTranslated = signal(localStorage.getItem(SHOW_TRANSLATED_KEY) !== 'false');
  /** The values every view shows: translated titles applied once per load, unless the originals are chosen. */
  readonly values = computed(() => {
    const v = this.loaded();
    return v && this.showTranslated() ? translateValues(v) : v;
  });
  readonly index = computed(() => buildIndex(this.values()));
  readonly settings = computed(() => settingEntries(this.values(), this.index()));
  /** Selecting the same cell again notifies again, so views that follow the selection (the grid's table) return to it. */
  readonly selected = signal<string | null>(null, { equal: () => false });
  /** Pinned cell paths in pin order, kept by the mod per game install. */
  readonly pins = computed<readonly string[]>(() => this.values()?.pins ?? []);

  constructor() {
    const timer = setInterval(() => void this.refreshState(), STATE_POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  start(game: string) {
    this.game = game;
    this.pinsMoveDue = true;
    void this.refreshState();
  }

  setShowTranslated(on: boolean) {
    localStorage.setItem(SHOW_TRANSLATED_KEY, String(on));
    this.showTranslated.set(on);
  }

  togglePin(path: string) {
    const on = !this.pins().includes(path);
    void this.act(() => this.api('pin', { path, on } satisfies PinArgs), on ? '已釘選' : '已取消釘選');
  }

  // Keyed by process name, not the pipe id: the pid suffix changes on every launch.
  private localPinsKey() {
    return LOCAL_PINS_KEY + this.game.replace(/-\d+$/, '');
  }

  /**
   * Pins in localStorage move into the mod in their order, once per connection, after the values loaded; cells that no
   * longer exist are dropped, as the mod pins existing cells only. A failure keeps the key for the next connection.
   * The op is idempotent, so two windows doing this at once is harmless.
   */
  private async movePins() {
    this.pinsMoveDue = false;
    const key = this.localPinsKey(), saved = localStorage.getItem(key);
    if (saved === null) return;
    const idx = this.index();
    try {
      for (const path of JSON.parse(saved) as string[])
        if (pathParts(idx, path).value !== undefined) await this.api('pin', { path, on: true } satisfies PinArgs);
    } catch (e) {
      this.toast.error('釘選無法移到遊戲的設定檔：' + (e as Error).message);
      return;
    }
    localStorage.removeItem(key);
    await this.loadValues();
  }

  /** One op on the game, once its mod is known to serve this app; resolves to the reply body. */
  async api<T>(op: string, args?: object): Promise<T> {
    await this.ensureCompatible();
    return replyBody<T>(await this.send(op, args));
  }

  /** Sends `hello` once per game: an incompatible mod gets nothing else; a busy or unreachable game is asked again next time. */
  private ensureCompatible(): Promise<void> {
    const known = this.compatibility();
    if (known) return known.ok ? Promise.resolve() : Promise.reject(new Error(compatibilityText(known)));
    return (this.checking ??= (async () => {
      const line = await this.send('hello');
      const c = checkHello(line);
      // An error status such as game-busy: replyBody throws it as for any op, and the next request asks again.
      if (!c) return void replyBody(line);
      this.compatibility.set(c);
      if (!c.ok) throw new Error(compatibilityText(c));
    })().finally(() => (this.checking = null)));
  }

  private async send(op: string, args?: object): Promise<string> {
    try {
      return await callGame(this.game, JSON.stringify({ op, args: args ?? {} }));
    } catch (e) {
      throw new Error(errorText(ERROR_TEXT, String(e)) ?? '連不上遊戲：' + e);
    }
  }

  /** Fetches a snapshot; only the newest request may replace the stored values. */
  async loadValues(): Promise<Values> {
    const seq = ++this.valuesSeq;
    const v = await this.api<Values>('values');
    if (seq === this.valuesSeq) this.loaded.set(v.ready ? v : null);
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
      const v = this.loaded();
      if (s.ready && (!v || v.epoch !== s.epoch || v.revision !== s.revision)) await this.loadValues();
      if (this.pinsMoveDue && this.loaded()) await this.movePins();
    } catch (e) {
      this.stateError.set((e as Error).message);
    } finally {
      this.stateInFlight = false;
    }
  }
}

function replyBody<T>(line: string): T {
  const reply = JSON.parse(line) as Reply<T>;
  if (reply.status >= 400) {
    const { error: code, message } = (reply.body as Partial<ErrorBody> | null) ?? {};
    const text = (code && errorText(ERROR_TEXT, code)) || code || '錯誤 ' + reply.status;
    throw new Error(message ? `${text}：${message}` : text);
  }
  return reply.body as T;
}
