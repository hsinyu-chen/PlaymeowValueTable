import { version } from '../package.json';
import type { Hello } from './api';

/** The protocol version this client tree (app and MCP server) is built for; the mod's NOTES.md, "Protocol version". */
export const CLIENT_API = 1;
/** The release version of this client tree. */
export const CLIENT_VERSION = version;

/** Why the mod and this client cannot work together. */
export type IncompatibleCode = 'mod-too-old' | 'client-too-old' | 'bad-hello';

/** The mod's answer to `hello`: whether it serves this client, with its own report when that was readable. */
export type Compatibility = { ok: true; mod: Hello } | Incompatible;
export type Incompatible = { ok: false; error: IncompatibleCode; mod: Hello | null };

const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

/**
 * Classifies the mod's reply line to `hello`. Undefined when the reply says nothing about compatibility (an error status
 * such as game-busy): the caller reports it like any failed request and asks again later. A mod from before `hello`
 * answers 404 unknown-op, so it is too old; a reply that cannot be read is bad-hello.
 */
export function checkHello(line: string): Compatibility | undefined {
  let reply: unknown;
  try {
    reply = JSON.parse(line);
  } catch {
    return { ok: false, error: 'bad-hello', mod: null };
  }
  const { status, body } = (typeof reply === 'object' && reply !== null ? reply : {}) as { status?: unknown; body?: unknown };
  const { error, api, minClient, version: modVersion } = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  if (status === 404 && error === 'unknown-op') return { ok: false, error: 'mod-too-old', mod: null };
  if (typeof status === 'number' && status >= 400) return undefined;
  if (status !== 200 || !count(api) || !count(minClient) || typeof modVersion !== 'string') return { ok: false, error: 'bad-hello', mod: null };
  const mod: Hello = { api, minClient, version: modVersion };
  if (api < CLIENT_API) return { ok: false, error: 'mod-too-old', mod };
  if (minClient > CLIENT_API) return { ok: false, error: 'client-too-old', mod };
  return { ok: true, mod };
}

/**
 * One game's `hello`, asked once: the classification is kept, and concurrent checks share the request in flight. Nothing
 * else is kept, so the next check asks again: a send error propagates as it is, and a reply with an error status goes to
 * `fail`, which throws the client's own error for it.
 */
export class HelloGate {
  private answer: Compatibility | undefined;
  private pending: Promise<Compatibility> | null = null;

  constructor(
    private readonly send: () => Promise<string>,
    private readonly fail: (line: string) => never,
  ) {}

  /** The kept classification, or undefined while no check got one. */
  get known() {
    return this.answer;
  }

  check(): Promise<Compatibility> {
    if (this.answer) return Promise.resolve(this.answer);
    return (this.pending ??= this.send()
      .then(line => (this.answer = checkHello(line) ?? this.fail(line)))
      .finally(() => (this.pending = null)));
  }
}
