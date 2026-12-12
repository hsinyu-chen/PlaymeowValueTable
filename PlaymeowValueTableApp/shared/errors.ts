import type { IncompatibleCode } from './compat';
import type { ScanError } from './scan';

/** Error codes of the mod's API and the pipe clients that every client words itself; any other code shows as is. */
export type GameErrorCode =
  | 'not-ready' | 'bad-path' | 'bad-value' | 'bad-field' | 'bad-modifier' | 'bad-request' | 'bad-script' | 'bad-client'
  | 'no-script-engine' | 'data-file-newer' | 'engine-unsupported' | 'unknown-op' | 'game-busy' | 'timeout';

export type ErrorCode = GameErrorCode | IncompatibleCode | ScanError;

/** One client's wording of every error code. */
export type ErrorTexts = Record<ErrorCode, string>;

export const errorText = (texts: ErrorTexts, code: string): string | undefined =>
  Object.hasOwn(texts, code) ? texts[code as ErrorCode] : undefined;
