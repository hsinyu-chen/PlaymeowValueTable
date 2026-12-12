import { readdirSync } from 'node:fs';
import { connect } from 'node:net';
import type { ErrorBody, Reply } from '../../shared/api';
import { errorText } from '../../shared/errors';
import { ERROR_TEXT } from './texts';

// Must match PipeServer.Prefix in the mod and PIPE_PREFIX in src-tauri/src/main.rs.
const PIPE_PREFIX = 'PlaymeowValueTable-';
const PIPE_DIR = '\\\\.\\pipe\\';
const MAX_RESPONSE = 64 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

/** A failed call to a game; tools report its message as an error result. */
export class GameError extends Error {}

/** Running games, as the pipe-name suffix "<ProcessName>-<pid>". */
export function listGames(): string[] {
  return readdirSync(PIPE_DIR).filter(n => n.startsWith(PIPE_PREFIX)).map(n => n.slice(PIPE_PREFIX.length)).sort();
}

/** One request per connection: writes one JSON line, reads one line back, and returns its body. */
export async function callGame<T>(game: string, op: string, args: object = {}): Promise<T> {
  const request = JSON.stringify({ op, args });
  if (/[\\/]/.test(game) || request.includes('\n')) throw new GameError('Invalid game id or request.');
  const line = await exchange(PIPE_DIR + PIPE_PREFIX + game, request);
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
