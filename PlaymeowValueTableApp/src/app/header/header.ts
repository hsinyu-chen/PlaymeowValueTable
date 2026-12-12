import { Component, inject } from '@angular/core';
import { LANGUAGES, type Language, chooseLanguage, language } from '../../language';
import { GamesService, gameLabel } from '../games.service';

/** The title, game selector and language selector; per-game status is projected in. */
@Component({
  selector: 'app-header',
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  protected readonly games = inject(GamesService);
  protected readonly gameLabel = gameLabel;
  protected readonly languages = LANGUAGES;
  protected readonly language = language;

  protected pick(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    if (value) this.games.choose(value);
  }

  protected chooseLanguage(event: Event) {
    chooseLanguage((event.target as HTMLSelectElement).value as Language);
  }
}
