import type { ErrorTexts } from '../../shared/errors';
import type { SourceDescription } from '../../shared/values';

/** The app's wording of the error codes of the mod's API, the pipe client and the scan engine. */
export const ERROR_TEXT: ErrorTexts = {
  'not-ready': '遊戲尚未讀檔或開新局',
  'stale': '存檔已變更，請重新開始掃描',
  'no-scan': '請先按「新掃描」',
  'need-value': '這個條件需要輸入數值',
  'bad-path': '這一格不能寫入',
  'bad-value': '數值格式不對（整數欄位只能填整數）',
  'bad-field': '這個欄位不能設倍率或腳本',
  'bad-modifier': '倍率要是數字，絕對值不超過 1,000,000',
  'bad-request': '請求格式不對',
  'bad-script': '腳本有誤',
  'bad-client': '請求沒有標明來源',
  'no-script-engine': '腳本引擎無法載入，無法儲存腳本',
  'data-file-newer': '設定檔是較新版的 mod 寫的，這個版本不會修改它',
  'game-busy': '遊戲忙碌中（可能在載入），請稍後再試',
  'bad-condition': '條件不適用',
  'timeout': '遊戲沒有回應',
};

/** A write source in a few words: the operator plus the fields it adds or subtracts, or what kind of write it is. */
export function sourceText(d: SourceDescription | null): string {
  switch (d?.kind) {
    case undefined: return '';
    case 'absolute': return '直接設值／重算';
    case 'other': return '非工作寫入';
    case 'set': return d.client === 'mcp' ? 'MCP 設值' : '面板設值';
    case 'relative': return d.op + ' ' + (d.refs.length ? d.refs.map(r => r.title).join('、') : '固定值');
  }
}
