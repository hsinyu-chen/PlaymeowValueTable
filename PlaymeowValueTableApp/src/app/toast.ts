import { Component, Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly message = signal<{ text: string; ok: boolean } | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  ok(text: string) { this.show(text, true); }
  error(text: string) { this.show(text, false); }

  private show(text: string, ok: boolean) {
    this.message.set({ text, ok });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.message.set(null), 4000);
  }
}

@Component({
  selector: 'app-toast',
  templateUrl: './toast.html',
  styleUrl: './toast.scss',
})
export class Toast {
  protected readonly toast = inject(ToastService);
}
