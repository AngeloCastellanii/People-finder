import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { ChatService } from '../../core/chat.service';
import type { ChatSummary } from '../../core/models';

@Component({
  selector: 'app-chats',
  templateUrl: './chats.page.html',
  imports: [RouterLink, IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem, IonLabel],
})
export class ChatsPage {
  private readonly chats = inject(ChatService);

  readonly loading = signal(true);
  readonly items = signal<ChatSummary[]>([]);

  async ionViewWillEnter(): Promise<void> {
    this.loading.set(true);
    this.items.set(await this.chats.listChats());
    this.loading.set(false);
  }
}
