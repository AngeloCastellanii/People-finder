import { Injectable, inject } from '@angular/core';
import type { RealtimeChannel } from '@supabase/supabase-js';

import { AuthService } from './auth.service';
import { mapAuthError } from './auth-errors';
import { mapMessage, mapProfile } from './mappers';
import { MediaService } from './media.service';
import type { ActionResult, ChatMessage, ChatSummary, Profile } from './models';
import { isSupabaseConfigured, supabase } from './supabase';
import { normalizeText } from './text';
import { validateMessage } from './validation';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly auth = inject(AuthService);
  private readonly media = inject(MediaService);

  async listChats(): Promise<ChatSummary[]> {
    const me = this.auth.user();
    if (!me || !isSupabaseConfigured) {
      return [];
    }

    const { data: friendships, error } = await supabase
      .from('friendships')
      .select('id, requester_id, addressee_id')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${me.id},addressee_id.eq.${me.id}`);

    if (error || !friendships?.length) {
      return [];
    }

    const friendshipIds = friendships.map((f) => f.id);
    const { data: chats } = await supabase
      .from('chats')
      .select('id, friendship_id, created_at')
      .in('friendship_id', friendshipIds);

    if (!chats?.length) {
      return [];
    }

    const summaries: ChatSummary[] = [];
    for (const chat of chats) {
      const friendship = friendships.find((f) => f.id === chat.friendship_id);
      if (!friendship) {
        continue;
      }
      const friendId =
        friendship.requester_id === me.id ? friendship.addressee_id : friendship.requester_id;
      const { data: profileRow } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', friendId)
        .maybeSingle();
      const friend = mapProfile(profileRow);
      if (!friend) {
        continue;
      }

      const { data: lastRows } = await supabase
        .from('messages')
        .select('body, image_url, created_at')
        .eq('chat_id', chat.id)
        .order('created_at', { ascending: false })
        .limit(1);

      const last = lastRows?.[0];
      summaries.push({
        chatId: chat.id,
        friendshipId: chat.friendship_id,
        friend,
        lastMessage: last
          ? last.body || (last.image_url ? '📷 Imagen' : null)
          : null,
        lastAt: last?.created_at ?? chat.created_at,
      });
    }

    return summaries.sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? ''));
  }

  async getChatPeer(chatId: string): Promise<Profile | null> {
    const me = this.auth.user();
    if (!me) {
      return null;
    }
    const { data: chat } = await supabase
      .from('chats')
      .select('friendship_id')
      .eq('id', chatId)
      .maybeSingle();
    if (!chat) {
      return null;
    }
    const { data: friendship } = await supabase
      .from('friendships')
      .select('requester_id, addressee_id, status')
      .eq('id', chat.friendship_id)
      .maybeSingle();
    if (!friendship || friendship.status !== 'accepted') {
      return null;
    }
    const friendId =
      friendship.requester_id === me.id ? friendship.addressee_id : friendship.requester_id;
    const { data } = await supabase.from('profiles').select('*').eq('id', friendId).maybeSingle();
    return mapProfile(data);
  }

  async loadMessages(chatId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('chat_id', chatId)
      .order('created_at', { ascending: true })
      .limit(200);
    if (error || !data) {
      return [];
    }
    return data.map((row) => mapMessage(row)).filter((m): m is ChatMessage => !!m);
  }

  subscribeMessages(chatId: string, onMessage: (message: ChatMessage) => void): RealtimeChannel {
    return supabase
      .channel(`chat:${chatId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `chat_id=eq.${chatId}`,
        },
        (payload) => {
          const message = mapMessage(payload.new as Record<string, unknown>);
          if (message) {
            onMessage(message);
          }
        },
      )
      .subscribe();
  }

  async unsubscribe(channel: RealtimeChannel | null): Promise<void> {
    if (channel) {
      await supabase.removeChannel(channel);
    }
  }

  async sendMessage(input: {
    chatId: string;
    body: string;
    image?: File | null;
  }): Promise<ActionResult> {
    const me = this.auth.user();
    if (!me) {
      return { ok: false, error: 'No hay sesión activa.' };
    }
    if (!isSupabaseConfigured) {
      return { ok: false, error: 'Supabase no está configurado.' };
    }

    const body = normalizeText(input.body);
    const check = validateMessage(body, !!input.image);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    try {
      let imageUrl: string | null = null;
      if (input.image) {
        const uploaded = await this.media.uploadImage({
          bucket: 'chat-images',
          userId: me.id,
          file: input.image,
        });
        if (!uploaded.ok || !uploaded.url) {
          return { ok: false, error: uploaded.error ?? 'No se pudo subir la imagen.' };
        }
        imageUrl = uploaded.url;
      }

      const { error } = await supabase.from('messages').insert({
        chat_id: input.chatId,
        sender_id: me.id,
        body,
        image_url: imageUrl,
      });
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthError(error) };
    }
  }
}
