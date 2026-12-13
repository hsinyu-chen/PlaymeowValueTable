import type { EngineState, MultiplierTransform, Transform } from '../../shared/api';
import { CLIENT_API, CLIENT_VERSION, type Incompatible } from '../../shared/compat';
import type { ErrorTexts } from '../../shared/errors';
import { TITLE_FILE_FORMAT, TITLE_MAX_LENGTH, type TitleFileError } from '../../shared/titles';
import { type Inactive, type SourceDescription, type VisibleTable, transformInactive, transformState } from '../../shared/values';

/** The app's wording of the error codes of the mod's API, the pipe client and the scan engine. */
export const ERROR_TEXT: ErrorTexts = {
  'not-ready': $localize`遊戲仍在載入資料`,
  'stale': $localize`存檔已變更，請重新開始掃描`,
  'no-scan': $localize`請先按「新掃描」`,
  'need-value': $localize`這個條件需要輸入數值`,
  'bad-path': $localize`這一格不能寫入`,
  'bad-value': $localize`數值格式不對（整數欄位只能填整數）`,
  'bad-field': $localize`這個欄位不能設倍率或腳本`,
  'bad-modifier': $localize`倍率要是數字，絕對值不超過 1,000,000`,
  'bad-request': $localize`請求格式不對`,
  'bad-script': $localize`腳本有誤`,
  'bad-client': $localize`請求沒有標明來源`,
  'no-script-engine': $localize`腳本引擎無法載入，無法儲存腳本`,
  'data-file-newer': $localize`設定檔是較新版的 mod 寫的，這個版本不會修改它`,
  'engine-unsupported': $localize`mod 不支援這款遊戲的引擎，沒有修改遊戲`,
  'unknown-op': $localize`mod 不認得這個操作（mod 可能比 app 舊）`,
  'mod-too-old': $localize`mod 版本太舊，這個 app 無法使用，請更新 mod`,
  'client-too-old': $localize`app 版本太舊，無法搭配這個 mod，請更新 app`,
  'bad-hello': $localize`mod 對版本檢查的回應無法辨識，請把 mod 和 app 更新到同一版`,
  'game-busy': $localize`遊戲忙碌中（可能在載入），請稍後再試`,
  'bad-condition': $localize`條件不適用`,
  'timeout': $localize`遊戲沒有回應`,
};

/** Joins the items of an inline list. */
export const listText = (items: readonly string[]) => items.join($localize`:separator between the items of an inline list:、`);

/** A message followed by its details, such as an error code's text and the mod's message. */
export const withDetail = (text: string, detail: string) => $localize`${text}:text:：${detail}:detail:`;

/** A value in parentheses after a label, such as a locked cell's value. */
export const inParens = (value: string) => $localize`（${value}:value:）`;

/** The tooltip of a pin button. */
export const pinTip = (pinned: boolean) => (pinned ? $localize`取消釘選` : $localize`釘選`);

/** Why the app and the game's mod cannot work together, naming both versions. */
export function compatibilityText(c: Incompatible): string {
  const mod = c.mod
    ? $localize`${c.mod.version}:version:（協定 ${c.mod.api}:protocol:）`
    : c.error === 'mod-too-old' ? $localize`早於版本檢查的版本` : $localize`無法辨識`;
  return $localize`${ERROR_TEXT[c.error]}:reason:。mod：${mod}:mod:；app：${CLIENT_VERSION}:appVersion:（協定 ${CLIENT_API}:appProtocol:）`;
}

/** Why the mod left the game unpatched: the game methods it lacks, else the mod's own reason as it wrote it. */
export const engineText = (e: EngineState) =>
  withDetail(ERROR_TEXT['engine-unsupported'], e.missing.length ? $localize`缺少遊戲方法：${listText(e.missing)}:missing:` : e.reason ?? '');

/** A write source in a few words: the operator plus the fields it adds or subtracts, or what kind of write it is. */
export function sourceText(d: SourceDescription | null): string {
  switch (d?.kind) {
    case undefined: return '';
    case 'absolute': return $localize`直接設值／重算`;
    case 'other': return $localize`非工作寫入`;
    case 'set': return d.client === 'mcp' ? $localize`MCP 設值` : $localize`面板設值`;
    case 'relative': return d.op + ' ' + (d.refs.length ? listText(d.refs.map(r => r.title)) : $localize`固定值`);
  }
}

/** Why a pasted title file cannot be imported. */
export function titleFileErrorText(e: TitleFileError): string {
  switch (e.error) {
    case 'not-title-file': return $localize`這不是值表名稱翻譯檔（缺少 "format": "${TITLE_FILE_FORMAT}:format:"）`;
    case 'newer-title-file': return $localize`這個值表名稱翻譯檔是第 ${e.version}:version: 版，這個 app 只讀到第 ${e.supported}:supported: 版，請更新 app`;
    case 'bad-title-entry':
      switch (e.reason) {
        case 'empty-original': return $localize`有一項的原文是空的`;
        case 'not-text': return $localize`「${e.original}:original:」的翻譯不是文字`;
        case 'too-long': return $localize`「${e.original}:original:」的翻譯超過 ${TITLE_MAX_LENGTH}:max: 個字`;
      }
  }
}

/** "<rows> × <visible fields>" of a table in the list. */
export const tableSizeText = ({ table, fields }: VisibleTable) => $localize`大小：${table.rows.length}:rows: × ${fields.length}:fields:`;

/** Why an enabled transform acts on no write: the mod's own reason for a script, which shows as it is. A disabled one says so in its state. */
export const inactiveText = (i: Exclude<Inactive, { cause: 'disabled' }>) =>
  i.cause === 'script' ? i.reason : $localize`沒有套用到任何寫入來源`;

const factorText = (f: number | null) => (f === null ? $localize`×不變` : `×${f}`);

/** A multiplier in one line: both factors, and how many sources it skips. */
const ruleSummary = ({ multiplier: m, excluded }: MultiplierTransform) =>
  $localize`增加 ${factorText(m.inc)}:increase:、減少 ${factorText(m.dec)}:decrease:` +
  (excluded.length ? $localize`、排除 ${excluded.length}:count: 個來源` : '');

/** The name of a transform by what it belongs to. */
export const TRANSFORM_NAME = { field: $localize`整欄設定`, cell: $localize`單格設定` } as const;

/**
 * A transform's one-line state for the settings strip and the panel header; title is why it is bad, if it is. A disabled
 * transform is not bad: it shows muted.
 */
export function transformStatus(t: Transform) {
  const state = transformState(t), disabled = state === 'disabled';
  const inactive = transformInactive(t), why = inactive && inactive.cause !== 'disabled' ? inactiveText(inactive) : null;
  const bad = state === 'inactive' || state === 'failing';
  if (t.script) {
    const text = disabled ? $localize`:state of a transform that is switched off:已停用` : state === 'inactive' ? $localize`未生效`
      : state === 'failing' ? $localize`出錯 ${t.script.errors}:count: 次` : $localize`生效中`;
    return { kind: 'script' as const, text, bad, disabled, title: disabled ? '' : why ?? t.script.lastError ?? '' };
  }
  const suffix = disabled ? $localize`:a disabled multiplier's state after its factors:、已停用` : inactive ? $localize`、未生效` : '';
  return { kind: 'multiplier' as const, text: ruleSummary(t) + suffix, bad, disabled, title: why ?? '' };
}
