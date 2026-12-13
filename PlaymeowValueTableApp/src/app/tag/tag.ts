import { Component, computed, input } from '@angular/core';
import type { Field, ReadyValues, Transform } from '../../../shared/api';
import { type PathParts, fieldKey, savedTransform } from '../../../shared/values';

export type TagKind = 'multiplier' | 'script' | 'cell-multiplier' | 'cell-script' | 'lock' | 'mixed' | 'absolute' | 'none' | 'applied';

/** One definition per tag, shared by the cells, the legend and the write log; css is its look when another kind's. */
export const TAGS: Record<TagKind, { label: string; legend: string; hint: string; css?: string }> = {
  multiplier: {
    label: $localize`倍率`,
    legend: $localize`整欄設定：倍率`,
    hint: $localize`這個欄位有整欄設定的倍率，套用到所有列（有啟用中單格設定的格子除外）。點選可查看或修改。`,
  },
  script: {
    label: $localize`腳本`,
    legend: $localize`整欄設定：腳本`,
    hint: $localize`這個欄位有整欄設定的腳本，套用到所有列（有啟用中單格設定的格子除外）、勾選來源的每次寫入。點選可查看或修改。`,
  },
  'cell-multiplier': {
    label: $localize`倍率`,
    legend: $localize`單格設定：倍率`,
    hint: $localize`這一格有單格設定的倍率，取代整欄設定。點選可查看或修改。`,
    css: 'multiplier cell',
  },
  'cell-script': {
    label: $localize`腳本`,
    legend: $localize`單格設定：腳本`,
    hint: $localize`這一格有單格設定的腳本，取代整欄設定。點選可查看或修改。`,
    css: 'script cell',
  },
  lock: { label: $localize`鎖定`, legend: $localize`已鎖定`, hint: $localize`這一格被鎖定：遊戲每次寫入都會被換回鎖定值。` },
  mixed: {
    label: $localize`混用`,
    legend: $localize`加減和重設都有，倍率只作用在加減`,
    hint: $localize`遊戲對這個欄位有時「自己 ± 某值」，有時直接設值或重算（例如每回合重設）。倍率只作用在加減的那部分。`,
  },
  absolute: {
    label: $localize`重算`,
    legend: $localize`每次重新計算，倍率無效`,
    hint: $localize`遊戲每次都重新計算或直接設定這個欄位，沒有變化量可乘，倍率不會作用；腳本勾選「直接設值／重算」時會作用。要放大它的效果，也可以對收到它的欄位設倍率，並只勾選對應來源。`,
  },
  none: {
    label: $localize`無寫入`,
    legend: $localize`遊戲不直接寫入，倍率與腳本無效`,
    hint: $localize`遊戲的一般工作從不直接寫入這個欄位（可能只在非工作寫入或讀檔時改變），倍率與腳本都不會作用。`,
  },
  applied: { label: $localize`規則`, legend: '', hint: $localize`這筆被規則（倍率或腳本）改寫：遊戲寫入的值 → 實際寫入的值。`, css: 'multiplier' },
};

export const isTagKind = (s: string | null): s is TagKind => s !== null && Object.hasOwn(TAGS, s);

/** A transform's tag by what it belongs to. */
export const transformTag = (t: Transform, cell: boolean): TagKind =>
  cell ? (t.script ? 'cell-script' : 'cell-multiplier') : t.script ? 'script' : 'multiplier';

/** A field's tags: its enabled field transform, and write shapes a multiplier does not fully act on. */
export function fieldTags(field: Field, key: string, values: ReadyValues | null): TagKind[] {
  const tags: TagKind[] = [];
  const t = values && savedTransform(values, { field: key });
  if (t?.enabled) tags.push(transformTag(t, false));
  const shape = field.writes;
  if (field.numeric && shape !== 'relative' && isTagKind(shape)) tags.push(shape);
  return tags;
}

/** A cell's own tag: its enabled cell transform, if it has one. */
export function cellTag(path: string, values: ReadyValues | null): TagKind | null {
  const t = values && savedTransform(values, { cell: path });
  return t?.enabled ? transformTag(t, true) : null;
}

/** A listed cell's tags: its field's while the cell exists, and its own. */
export function cellTags(path: string, p: PathParts, values: ReadyValues | null): TagKind[] {
  const own = cellTag(path, values);
  return [...(p.value !== undefined && p.fieldInfo ? fieldTags(p.fieldInfo, fieldKey(path), values) : []), ...(own ? [own] : [])];
}

/** A muted tag stands for a setting that is kept but disabled. */
@Component({
  selector: 'app-tag',
  templateUrl: './tag.html',
  styleUrl: './tag.scss',
  host: { '[class]': 'cssClass()', '[class.muted]': 'muted()', '[title]': 'muted() ? disabledHint : def().hint' },
})
export class Tag {
  readonly kind = input.required<TagKind>();
  readonly muted = input(false);
  protected readonly def = computed(() => TAGS[this.kind()]);
  protected readonly cssClass = computed(() => this.def().css ?? this.kind());
  protected readonly disabledHint = $localize`這個設定已停用，不會作用；打開「啟用」開關可恢復。`;
}
