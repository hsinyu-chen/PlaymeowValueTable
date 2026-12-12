import { Component, computed, input } from '@angular/core';
import type { Field } from '../../../shared/api';

export type TagKind = 'rule' | 'lock' | 'mixed' | 'absolute' | 'none' | 'applied';

/** One definition per tag, shared by the cells, the legend and the write log. */
export const TAGS: Record<TagKind, { label: string; legend: string; hint: string }> = {
  rule: { label: '倍率', legend: '有倍率規則', hint: '這個欄位設了倍率規則，套用到所有列。點選可查看或修改。' },
  lock: { label: '鎖定', legend: '已鎖定', hint: '這一格被鎖定：遊戲每次寫入都會被換回鎖定值。' },
  mixed: { label: '混用', legend: '加減和重設都有，倍率只作用在加減', hint: '遊戲對這個欄位有時「自己 ± 某值」，有時直接設值或重算（例如每回合重設）。倍率只作用在加減的那部分。' },
  absolute: { label: '重算', legend: '每次重新計算，倍率無效', hint: '遊戲每次都重新計算或直接設定這個欄位，沒有變化量可乘，倍率不會作用。要放大它的效果，請對收到它的欄位設倍率，並只勾選對應來源。' },
  none: { label: '無寫入', legend: '遊戲不直接寫入，倍率無效', hint: '遊戲的一般工作從不直接寫入這個欄位（可能只在資料表操作或讀檔時改變），倍率不會作用。' },
  applied: { label: '倍率', legend: '', hint: '這筆被倍率規則改寫：遊戲算出的值 → 實際寫入的值。' },
};

export const isTagKind = (s: string | null): s is TagKind => s !== null && Object.hasOwn(TAGS, s);

/** A field's tags: its multiplier rule, and write shapes a multiplier does not fully act on. */
export function fieldTags(field: Field, hasRule: boolean): TagKind[] {
  const tags: TagKind[] = hasRule ? ['rule'] : [];
  const shape = field.writes;
  if (field.numeric && shape !== 'relative' && isTagKind(shape)) tags.push(shape);
  return tags;
}

@Component({
  selector: 'app-tag',
  templateUrl: './tag.html',
  styleUrl: './tag.scss',
  host: { '[class]': 'cssClass()', '[title]': 'def().hint' },
})
export class Tag {
  readonly kind = input.required<TagKind>();
  protected readonly def = computed(() => TAGS[this.kind()]);
  protected readonly cssClass = computed(() => (this.kind() === 'applied' ? 'rule' : this.kind()));
}
