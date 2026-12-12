import { Component, computed, inject } from '@angular/core';
import { Game } from './game/game';
import { GamesService } from './games.service';
import { Header } from './header/header';
import { Toast } from './toast';

@Component({
  selector: 'app-root',
  imports: [Game, Header, Toast],
  templateUrl: './app.html',
})
export class App {
  private readonly games = inject(GamesService);
  /** Zero or one game: tracking by id recreates the game view on every switch. */
  protected readonly connected = computed(() => {
    const g = this.games.game();
    return g ? [g] : [];
  });
  protected readonly anyRunning = computed(() => this.games.games().length > 0);
}
