import { Component, inject } from '@angular/core';
import { GamesService, gameLabel } from '../games.service';

/** The title and game selector; per-game status is projected in. */
@Component({
  selector: 'app-header',
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  protected readonly games = inject(GamesService);
  protected readonly gameLabel = gameLabel;

  protected pick(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    if (value) this.games.choose(value);
  }
}
