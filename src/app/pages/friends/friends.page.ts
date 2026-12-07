import { Component, inject, signal } from '@angular/core';
import { NgStyle } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { FriendsService } from '../../core/friends.service';
import type { Friendship, Profile } from '../../core/models';

@Component({
  selector: 'app-friends',
  templateUrl: './friends.page.html',
  imports: [
    NgStyle,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonButton,
  ],
})
export class FriendsPage {
  private readonly friends = inject(FriendsService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly friendsList = signal<Profile[]>([]);
  readonly incoming = signal<Array<{ friendship: Friendship; from: Profile }>>([]);
  readonly dragX = signal<Record<string, number>>({});

  private starts: Record<string, number | undefined> = {};

  async ionViewWillEnter(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    const [friendsList, incoming] = await Promise.all([
      this.friends.listFriends(),
      this.friends.listIncoming(),
    ]);
    this.friendsList.set(friendsList);
    this.incoming.set(incoming);
    this.loading.set(false);
  }

  onDown(id: string, event: PointerEvent): void {
    this.starts[id] = event.clientX;
  }

  onMove(id: string, event: PointerEvent): void {
    if (this.starts[id] == null) {
      return;
    }
    const x = event.clientX - this.starts[id];
    this.dragX.update((map) => ({ ...map, [id]: x }));
  }

  async onUp(id: string): Promise<void> {
    const x = this.dragX()[id] ?? 0;
    this.starts = { ...this.starts, [id]: undefined as unknown as number };
    this.dragX.update((map) => ({ ...map, [id]: 0 }));
    if (x > 100) {
      await this.accept(id);
    } else if (x < -100) {
      await this.reject(id);
    }
  }

  async accept(friendshipId: string): Promise<void> {
    const result = await this.friends.acceptRequest(friendshipId);
    if (!result.ok) {
      this.error.set(result.error ?? 'No se pudo aceptar.');
      return;
    }
    await this.reload();
  }

  async reject(friendshipId: string): Promise<void> {
    const result = await this.friends.rejectRequest(friendshipId);
    if (!result.ok) {
      this.error.set(result.error ?? 'No se pudo rechazar.');
      return;
    }
    await this.reload();
  }

  rowStyle(id: string): Record<string, string> {
    const x = this.dragX()[id] ?? 0;
    return { transform: `translateX(${x}px)` };
  }
}
