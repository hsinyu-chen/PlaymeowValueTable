import { CLIENT_API, CLIENT_VERSION, type Incompatible } from '../../shared/compat';
import type { ErrorTexts } from '../../shared/errors';
import { TITLE_FILE_FORMAT, TITLE_MAX_LENGTH, type TitleFileError } from '../../shared/titles';
import type { SourceDescription } from '../../shared/values';

/** The MCP server's wording of the error codes of the mod's API, the pipe client and the scan engine. */
export const ERROR_TEXT: ErrorTexts = {
  'not-ready': 'the game is still loading its data',
  'stale': 'a save was loaded since the scan started; start a new scan',
  'no-scan': 'no scan is running; start one first',
  'need-value': 'this condition needs a value',
  'bad-path': 'not a cell this op accepts',
  'bad-value': 'not a valid number for this cell (integer fields take whole numbers only)',
  'bad-field': 'this field cannot have a multiplier or a script',
  'bad-modifier': 'a factor must be a number with an absolute value up to 1,000,000',
  'bad-request': 'malformed request',
  'bad-script': 'the script does not compile',
  'bad-client': 'the request does not name its client',
  'no-script-engine': 'the script engine could not be loaded, so scripts cannot be saved',
  'data-file-newer': 'a newer version of the mod wrote this data file, so this version does not change it',
  'engine-unsupported': 'the mod does not support this game\'s engine, so it left the game unpatched',
  'unknown-op': 'the mod does not know this op (it may be older than this client)',
  'mod-too-old': 'the mod is too old for this MCP server; update the mod',
  'client-too-old': 'this MCP server is too old for the mod; update the MCP server, using the same release for the mod, the app and the MCP server',
  'bad-hello': 'the mod\'s answer to the version check cannot be read; install the mod and the MCP server from the same release',
  'game-busy': 'the game is busy (possibly loading); try again shortly',
  'bad-condition': 'this condition does not apply here',
  'timeout': 'the game did not answer',
};

/** Why this server and the game's mod cannot work together, naming both versions. */
export function compatibilityText(c: Incompatible): string {
  const mod = c.mod ? `${c.mod.version} (protocol ${c.mod.api})` : c.error === 'mod-too-old' ? 'a version from before the version check' : 'unreadable';
  return `The game's mod does not work with this MCP server: ${ERROR_TEXT[c.error]}. Mod: ${mod}; MCP server: ${CLIENT_VERSION} (protocol ${CLIENT_API}).`;
}

/** A write source in a few words: what the write adds or subtracts, or what kind of write it is. */
export function sourceText(d: SourceDescription | null): string {
  switch (d?.kind) {
    case undefined: return '';
    case 'absolute': return 'direct set or recompute';
    case 'other': return 'write outside a bind job';
    case 'set': return d.client === 'mcp' ? 'set through MCP' : 'set in the app';
    case 'relative': return `self ${d.op} ` + (d.refs.length ? d.refs.map(r => r.title).join(', ') : 'constant');
  }
}

/** Why a value table translation file cannot be imported. */
export function titleFileErrorText(e: TitleFileError): string {
  switch (e.error) {
    case 'not-title-file':
      return `Not a value table translation file: it needs "format": "${TITLE_FILE_FORMAT}", an integer "version" and a "names" object, as export_names returns in "document". ` +
        'A plain {"<original>": "<translation>"} object goes in "names" instead.';
    case 'newer-title-file':
      return `The value table translation file is version ${e.version}; this MCP server reads up to version ${e.supported}. Update the MCP server, using the same release for the mod, the app and the MCP server.`;
    case 'bad-title-entry':
      switch (e.reason) {
        case 'empty-original': return 'An entry has an empty original name.';
        case 'not-text': return `The translation of "${e.original}" must be a string, or null to delete it.`;
        case 'too-long': return `The translation of "${e.original}" is longer than ${TITLE_MAX_LENGTH} characters.`;
      }
  }
}
