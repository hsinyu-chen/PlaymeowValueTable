/** Messages for the error codes of the mod's API, the pipe client and the scan engine. */
export const ERROR_TEXT: Record<string, string> = {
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
  'has-rule': '這個欄位已設倍率，請先清除倍率再設腳本',
  'has-script': '這個欄位已有腳本，請先清除腳本再設倍率',
  'no-script-engine': '腳本引擎無法載入，無法儲存腳本',
  'game-busy': '遊戲忙碌中（可能在載入），請稍後再試',
  'bad-condition': '條件不適用',
  'timeout': '遊戲沒有回應',
};
