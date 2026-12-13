import { Component, computed, input } from '@angular/core';

const STAR = 'M12 2.8l2.85 5.78 6.38.93-4.62 4.5 1.09 6.35L12 17.36l-5.7 3 1.09-6.35-4.62-4.5 6.38-.93z';

/** Paths on a 24-unit grid; a filled icon is its outline filled, so paired states keep one box. */
const ICONS = {
  star: { d: STAR, fill: false },
  'star-filled': { d: STAR, fill: true },
  close: { d: 'M6.5 6.5l11 11M17.5 6.5l-11 11', fill: false },
} satisfies Record<string, { d: string; fill: boolean }>;

export type IconName = keyof typeof ICONS;

/** A drawn icon, 1em square in the text's color; the element around it carries the wording (title, aria-label). */
@Component({
  selector: 'app-icon',
  templateUrl: './icon.html',
  styleUrl: './icon.scss',
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly icon = computed(() => ICONS[this.name()]);
}
