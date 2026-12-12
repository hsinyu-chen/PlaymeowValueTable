import { readdirSync } from 'node:fs';
import { connect } from 'node:net';
import type { ErrorBody, Reply } from '../../shared/api';
import { type Compatibility, checkHello } from '../../shared/compat';
import { errorText } from '../../shared/errors';
import { ERROR_TEXT, compatibilityText } from './texts';

// Must match PipeServer.Prefix in the mod and PIPE_PREFIX in src-tauri/src/main.rs.
const PIPE_PREFIX = 'PlaymeowValueTable-';
const PIPE_DIR = '\\\\.\\pipe\\';
const MAX_RESPONSE = 64 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

/** A failed call to a game; tools report its message as an error result. */
export class GameError extends Error {}

/** Each game's answer to `hello`, by game id; a pid is not reused while its game runs, so an id keeps its mod. */
const checked = new Map<string, Compatibility>();
/** The `hello` in flight per game id, shared by concurrent calls. */
const checking = new Map<string, Promise<void>>();

/** Running games, as the pipe-name suffix "<ProcessName>-<pid>"; forgets the checks of games that stopped. */
export function listGames(): string[] {
  const running = readdirSync(PIPE_DIR).filter(n => n.startsWith(PIPE_PREFIX)).map(n => n.slice(PIPE_PREFIX.length)).sort();
  for (const g of checked.keys()) if (!running.includes(g)) checked.delete(g);
  return running;
}

/** The game's answer to `hello`, or undefined while no call has checked it. */
export const knownCompatibility = (game: string) => checked.get(game);

/** One op on a game, once the game's mod is known to serve this client; returns the reply body. */
export async function callGame<T>(game: string, op: string, args: object = {}): Promise<T> {
  await ensureCompatible(game);
  return replyBody<T>(await request(game, op, args));
}

/** Sends `hello` once per game: an incompatible mod gets nothing else; a busy or unreachable game is asked again next time. */
function ensureCompatible(game: string): Promise<void> {
  const known = checked.get(game);
  if (known) return known.ok ? Promise.resolve() : Promise.reject(new GameError(compatibilityText(known)));
  let pending = checking.get(game);
  if (!pending) {
    pending = (async () => {
      const line = await request(game, 'hello', {});
      const c = checkHello(line);
      // An error status such as game-busy: replyBody throws it as for any op, and the next call asks again.
      if (!c) return void replyBody(line);
      checked.set(game, c);
      if (!c.ok) throw new GameError(compatibilityText(c));
    })().finally(() => checking.delete(game));
    checking.set(game, pending);
  }
  return pending;
}

/** One request per connection: writes one JSON line and returns the reply line. */
async function request(game: string, op: string, args: object): Promise<string> {
  const line = JSON.stringify({ op, args });
  if (/[\\/]/.test(game) || line.includes('\n')) throw new GameError('Invalid game id or request.');
  return exchange(PIPE_DIR + PIPE_PREFIX + game, line);
}

function replyBody<T>(line: string): T {
  let reply: Reply<T>;
  try {
    reply = JSON.parse(line) as Reply<T>;
  } catch {
    throw new GameError('The game sent a reply that is not JSON.');
  }
  if (reply.status !== 200) {
    const body = (reply.body as Partial<ErrorBody> | null) ?? {};
    const code = body.error ?? String(reply.status);
    const text = errorText(ERROR_TEXT, code);
    throw new GameError(`The game answered ${reply.status} ${code}${text ? ` (${text})` : ''}.${body.message ? ' ' + body.message : ''}`);
  }
  return reply.body as T;
}

function exchange(path: string, request: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(path);
    const chunks: Buffer[] = [];
    let size = 0;
    const fail = (message: string) => {
      socket.destroy();
      reject(new GameError(message));
    };
    socket.setTimeout(TIMEOUT_MS, () => fail('The game did not answer within 10 s.'));
    socket.on('connect', () => socket.write(request + '\n'));
    socket.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_RESPONSE) return fail('The reply exceeded 64 MB.');
      chunks.push(chunk);
      const nl = chunk.indexOf(0x0a);
      if (nl < 0) return;
      socket.destroy();
      resolve(Buffer.concat(chunks).toString('utf8', 0, size - chunk.length + nl));
    });
    socket.on('end', () => fail('The game closed the connection without a full reply.'));
    socket.on('error', (e: NodeJS.ErrnoException) => fail(pipeMessage(e)));
  });
}

function pipeMessage(e: NodeJS.ErrnoException) {
  if (e.code === 'ENOENT') return 'The game is not running any more (its pipe is gone).';
  if (e.code === 'EBUSY') return 'The game is busy (pipe busy); try again shortly.';
  return 'Pipe error: ' + e.message;
}
