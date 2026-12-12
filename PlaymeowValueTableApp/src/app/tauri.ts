import { invoke } from '@tauri-apps/api/core';

/** Running games, as the pipe-name suffix "<ProcessName>-<pid>". */
export const listGames = () => invoke<string[]>('list_games');

/** Sends one request line to a game; resolves to its raw reply line, rejects with the Rust error string. */
export const callGame = (game: string, request: string) => invoke<string>('call_game', { game, request });
