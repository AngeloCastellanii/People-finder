import { Injectable, inject } from '@angular/core';

import { AuthService } from './auth.service';
import { mapAuthError } from './auth-errors';
import { mapFriendship, mapProfile } from './mappers';
import { isMutualMatch } from './matching';
import type { ActionResult, Friendship, Profile } from './models';
import { isSupabaseConfigured, supabase } from './supabase';

@Injectable({ providedIn: 'root' })
export class FriendsService {
  private readonly auth = inject(AuthService);

  async listDiscoverable(): Promise<Profile[]> {
    const me = this.auth.user();
    if (!me || !isSupabaseConfigured) {
      return [];
    }

    const { data: relations, error: relError } = await supabase
      .from('friendships')
      .select('requester_id, addressee_id')
      .or(`requester_id.eq.${me.id},addressee_id.eq.${me.id}`);

    if (relError) {
      return [];
    }

    const excluded = new Set<string>([me.id]);
    for (const row of relations ?? []) {
      if (typeof row.requester_id === 'string') {
        excluded.add(row.requester_id);
      }
      if (typeof row.addressee_id === 'string') {
        excluded.add(row.addressee_id);
      }
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(40);

    if (error || !data) {
      return [];
    }

    return data
      .map((row) => mapProfile(row))
      .filter((p): p is Profile => !!p && !excluded.has(p.id) && isMutualMatch(me, p));
  }

  async listFriends(): Promise<Profile[]> {
    const me = this.auth.user();
    if (!me || !isSupabaseConfigured) {
      return [];
    }

    const { data, error } = await supabase
      .from('friendships')
      .select('id, requester_id, addressee_id, status, created_at')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${me.id},addressee_id.eq.${me.id}`);

    if (error || !data) {
      return [];
    }

    const otherIds = data.map((row) =>
      row.requester_id === me.id ? row.addressee_id : row.requester_id,
    );

    if (!otherIds.length) {
      return [];
    }

    const { data: profiles, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .in('id', otherIds);

    if (profileError || !profiles) {
      return [];
    }

    return profiles.map((row) => mapProfile(row)).filter((p): p is Profile => !!p);
  }

  async listIncoming(): Promise<Array<{ friendship: Friendship; from: Profile }>> {
    const me = this.auth.user();
    if (!me || !isSupabaseConfigured) {
      return [];
    }

    const { data, error } = await supabase
      .from('friendships')
      .select('id, requester_id, addressee_id, status, created_at')
      .eq('addressee_id', me.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error || !data) {
      return [];
    }

    const result: Array<{ friendship: Friendship; from: Profile }> = [];
    for (const row of data) {
      const friendship = mapFriendship(row);
      if (!friendship) {
        continue;
      }
      const { data: profileRow } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', friendship.requesterId)
        .maybeSingle();
      const from = mapProfile(profileRow);
      if (from) {
        result.push({ friendship, from });
      }
    }
    return result;
  }

  async swipeRight(targetId: string): Promise<ActionResult> {
    return this.createOrAccept(targetId);
  }

  async swipeLeft(targetId: string): Promise<ActionResult> {
    return this.pass(targetId);
  }

  async acceptRequest(friendshipId: string): Promise<ActionResult> {
    const me = this.auth.user();
    if (!me) {
      return { ok: false, error: 'No hay sesión activa.' };
    }
    try {
      const { error } = await supabase
        .from('friendships')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', friendshipId)
        .eq('addressee_id', me.id)
        .eq('status', 'pending');
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthError(error) };
    }
  }

  async rejectRequest(friendshipId: string): Promise<ActionResult> {
    const me = this.auth.user();
    if (!me) {
      return { ok: false, error: 'No hay sesión activa.' };
    }
    try {
      const { error } = await supabase
        .from('friendships')
        .update({ status: 'rejected', updated_at: new Date().toISOString() })
        .eq('id', friendshipId)
        .eq('addressee_id', me.id)
        .eq('status', 'pending');
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthError(error) };
    }
  }

  private async createOrAccept(targetId: string): Promise<ActionResult> {
    const me = this.auth.user();
    if (!me) {
      return { ok: false, error: 'No hay sesión activa.' };
    }
    if (targetId === me.id) {
      return { ok: false, error: 'No puedes agregarte a ti mismo.' };
    }

    try {
      const { data: incoming } = await supabase
        .from('friendships')
        .select('id, status')
        .eq('requester_id', targetId)
        .eq('addressee_id', me.id)
        .maybeSingle();

      if (incoming?.id && incoming.status === 'pending') {
        return this.acceptRequest(incoming.id);
      }

      const { error } = await supabase.from('friendships').insert({
        requester_id: me.id,
        addressee_id: targetId,
        status: 'pending',
      });
      if (error) {
        if (error.code === '23505') {
          return { ok: true };
        }
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthError(error) };
    }
  }

  private async pass(targetId: string): Promise<ActionResult> {
    const me = this.auth.user();
    if (!me) {
      return { ok: false, error: 'No hay sesión activa.' };
    }
    try {
      const { error } = await supabase.from('friendships').insert({
        requester_id: me.id,
        addressee_id: targetId,
        status: 'passed',
      });
      if (error) {
        if (error.code === '23505') {
          return { ok: true };
        }
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthError(error) };
    }
  }
}
