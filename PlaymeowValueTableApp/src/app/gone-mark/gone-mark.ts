import { Component } from '@angular/core';
import { Icon } from '../icon/icon';

const GONE = $localize`:gone label|Marks a listed cell or field that is not in the game's current data:目前資料中沒有`;

/** Marks a listed cell or field that is not in the game's current data. */
@Component({
  selector: 'app-gone-mark',
  imports: [Icon],
  templateUrl: './gone-mark.html',
  styleUrl: './gone-mark.scss',
  host: { role: 'img', '[attr.title]': 'text', '[attr.aria-label]': 'text' },
})
export class GoneMark {
  protected readonly text = GONE;
}
