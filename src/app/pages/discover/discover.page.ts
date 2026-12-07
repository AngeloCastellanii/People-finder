import { Component, inject, signal } from '@angular/core';
import { NgStyle } from '@angular/common';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { FriendsService } from '../../core/friends.service';
import { genderLabel } from '../../core/matching';
import type { Profile } from '../../core/models';

@Component({
  selector: 'app-discover',
  templateUrl: './discover.page.html',
  imports: [NgStyle, IonHeader, IonToolbar, IonTitle, IonContent, IonButton],
})
export class DiscoverPage {
  private readonly friends = inject(FriendsService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly stack = signal<Profile[]>([]);
  readonly offsetX = signal(0);
  readonly dragging = signal(false);

  private startX = 0;

  async ionViewWillEnter(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.stack.set(await this.friends.listDiscoverable());
    this.loading.set(false);
  }

  get current(): Profile | null {
    return this.stack()[0] ?? null;
  }

  onPointerDown(event: PointerEvent): void {
    if (!this.current) {
      return;
    }
    this.dragging.set(true);
    this.startX = event.clientX;
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.dragging()) {
      return;
    }
    this.offsetX.set(event.clientX - this.startX);
  }

  async onPointerUp(): Promise<void> {
    if (!this.dragging()) {
      return;
    }
    this.dragging.set(false);
    const x = this.offsetX();
    this.offsetX.set(0);
    if (x > 110) {
      await this.decide(true);
    } else if (x < -110) {
      await this.decide(false);
    }
  }

  async decide(accept: boolean): Promise<void> {
    const person = this.current;
    if (!person) {
      return;
    }
    this.stack.update((list) => list.slice(1));
    const result = accept
      ? await this.friends.swipeRight(person.id)
      : await this.friends.swipeLeft(person.id);
    if (!result.ok) {
      this.error.set(result.error ?? 'No se pudo guardar el gesto.');
      this.stack.update((list) => [person, ...list]);
    }
  }

  cardStyle(): Record<string, string> {
    const x = this.offsetX();
    const rot = Math.max(-12, Math.min(12, x / 18));
    return {
      transform: `translateX(${x}px) rotate(${rot}deg)`,
      opacity: String(1 - Math.min(0.35, Math.abs(x) / 400)),
    };
  }

  labelFor(person: Profile): string {
    return genderLabel(person.gender);
  }
}
