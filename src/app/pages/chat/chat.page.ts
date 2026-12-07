import { Component, inject, input, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBackButton,
  IonButtons,
  IonButton,
  IonContent,
  IonFooter,
  IonHeader,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import type { RealtimeChannel } from '@supabase/supabase-js';

import { AuthService } from '../../core/auth.service';
import { ChatService } from '../../core/chat.service';
import type { ChatMessage, Profile } from '../../core/models';

@Component({
  selector: 'app-chat',
  templateUrl: './chat.page.html',
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonFooter,
    IonButton,
  ],
})
export class ChatPage implements OnDestroy {
  readonly id = input.required<string>();

  private readonly auth = inject(AuthService);
  private readonly chats = inject(ChatService);

  readonly me = this.auth.user;
  readonly peer = signal<Profile | null>(null);
  readonly messages = signal<ChatMessage[]>([]);
  readonly body = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly pendingImage = signal<File | null>(null);
  readonly preview = signal<string | null>(null);

  private channel: RealtimeChannel | null = null;

  async ionViewWillEnter(): Promise<void> {
    const chatId = this.id();
    this.peer.set(await this.chats.getChatPeer(chatId));
    this.messages.set(await this.chats.loadMessages(chatId));
    await this.chats.unsubscribe(this.channel);
    this.channel = this.chats.subscribeMessages(chatId, (message) => {
      this.messages.update((list) =>
        list.some((m) => m.id === message.id) ? list : [...list, message],
      );
    });
  }

  async ionViewWillLeave(): Promise<void> {
    await this.chats.unsubscribe(this.channel);
    this.channel = null;
  }

  async ngOnDestroy(): Promise<void> {
    await this.chats.unsubscribe(this.channel);
  }

  pickImage(): void {
    document.getElementById('chat-image')?.click();
  }

  onImage(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.pendingImage.set(file);
    if (this.preview()) {
      URL.revokeObjectURL(this.preview()!);
    }
    this.preview.set(file ? URL.createObjectURL(file) : null);
  }

  clearImage(): void {
    if (this.preview()) {
      URL.revokeObjectURL(this.preview()!);
    }
    this.preview.set(null);
    this.pendingImage.set(null);
  }

  async send(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.error.set('');
    this.busy.set(true);
    const result = await this.chats.sendMessage({
      chatId: this.id(),
      body: this.body(),
      image: this.pendingImage(),
    });
    this.busy.set(false);
    if (!result.ok) {
      this.error.set(result.error ?? 'No se pudo enviar.');
      return;
    }
    this.body.set('');
    this.clearImage();
  }

  formatTime(value: string): string {
    if (!value) {
      return '';
    }
    return new Date(value).toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
