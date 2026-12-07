import { Injectable, signal } from '@angular/core';

import { mapAuthError } from './auth-errors';
import { LIMITS } from './limits';
import { mapProfile } from './mappers';
import { MediaService } from './media.service';
import type { ActionResult, Gender, LookingFor, Profile } from './models';
import { isSupabaseConfigured, supabase } from './supabase';
import { normalizeText } from './text';
import {
  asGender,
  asLookingFor,
  clipText,
  validateBio,
  validateEmail,
  validateGender,
  validateImageFile,
  validateLookingFor,
  validateName,
  validatePassword,
} from './validation';

const CONFIG_ERROR =
  'Supabase no está configurado. Crea un archivo .env con SUPABASE_URL y SUPABASE_ANON_KEY y vuelve a iniciar la app.';

let authInFlight = false;
let authCooldownUntil = 0;

function beginAuthRequest(): ActionResult {
  const now = Date.now();
  if (now < authCooldownUntil) {
    const seconds = Math.max(1, Math.ceil((authCooldownUntil - now) / 1000));
    return { ok: false, error: `Espera ${seconds}s antes de intentar de nuevo.` };
  }
  if (authInFlight) {
    return { ok: false, error: 'Ya hay un intento en curso. Espera un momento.' };
  }
  authInFlight = true;
  return { ok: true };
}

function endAuthRequest(failed: boolean) {
  authInFlight = false;
  if (failed) {
    authCooldownUntil = Date.now() + 2500;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly user = signal<Profile | null>(null);
  readonly loading = signal(true);
  readonly ready: Promise<void>;

  constructor(private readonly media: MediaService) {
    this.ready = this.bootstrap();
  }

  async register(input: {
    name: string;
    email: string;
    password: string;
    bio: string;
    gender: string;
    lookingFor: string;
    avatar?: File | null;
  }): Promise<ActionResult> {
    if (!isSupabaseConfigured) {
      return { ok: false, error: CONFIG_ERROR };
    }
    const gate = beginAuthRequest();
    if (!gate.ok) {
      return gate;
    }

    const nameCheck = validateName(input.name);
    if (!nameCheck.ok) {
      endAuthRequest(false);
      return { ok: false, error: nameCheck.error };
    }
    const emailCheck = validateEmail(input.email);
    if (!emailCheck.ok) {
      endAuthRequest(false);
      return { ok: false, error: emailCheck.error };
    }
    const passwordCheck = validatePassword(input.password);
    if (!passwordCheck.ok) {
      endAuthRequest(false);
      return { ok: false, error: passwordCheck.error };
    }
    const bioCheck = validateBio(input.bio);
    if (!bioCheck.ok) {
      endAuthRequest(false);
      return { ok: false, error: bioCheck.error };
    }
    if (!validateGender(input.gender)) {
      endAuthRequest(false);
      return { ok: false, error: 'Elige tu género.' };
    }
    if (!validateLookingFor(input.lookingFor)) {
      endAuthRequest(false);
      return { ok: false, error: 'Elige a quién te gustaría conocer.' };
    }
    if (input.avatar) {
      const imageCheck = validateImageFile(input.avatar);
      if (!imageCheck.ok) {
        endAuthRequest(false);
        return { ok: false, error: imageCheck.error };
      }
    }

    const name = normalizeText(input.name);
    const email = normalizeText(input.email).toLowerCase();
    const bio = normalizeText(input.bio);
    const gender: Gender = input.gender;
    const lookingFor: LookingFor = input.lookingFor;

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: input.password,
        options: { data: { name, bio, gender, looking_for: lookingFor } },
      });
      if (error) {
        endAuthRequest(true);
        return { ok: false, error: mapAuthError(error) };
      }
      if (!data.user || !data.session) {
        endAuthRequest(true);
        return {
          ok: false,
          error:
            'La cuenta ya existe o falta confirmar el correo. En Supabase apaga Confirm email y entra con Ya tengo cuenta.',
        };
      }

      let avatarUrl: string | null = null;
      if (input.avatar) {
        const uploaded = await this.media.uploadImage({
          bucket: 'avatars',
          userId: data.user.id,
          file: input.avatar,
        });
        if (!uploaded.ok || !uploaded.url) {
          endAuthRequest(true);
          return { ok: false, error: uploaded.error ?? 'No se pudo subir la foto de perfil.' };
        }
        avatarUrl = uploaded.url;
      }

      const profile = await this.ensureProfile({
        id: data.user.id,
        name,
        email,
        bio,
        avatarUrl,
        gender,
        lookingFor,
      });
      this.user.set(profile);
      endAuthRequest(false);
      return profile
        ? { ok: true }
        : { ok: false, error: 'La cuenta se creó, pero no se pudo guardar el perfil.' };
    } catch (error) {
      endAuthRequest(true);
      return { ok: false, error: mapAuthError(error) };
    }
  }

  async login(input: { email: string; password: string }): Promise<ActionResult> {
    if (!isSupabaseConfigured) {
      return { ok: false, error: CONFIG_ERROR };
    }
    const gate = beginAuthRequest();
    if (!gate.ok) {
      return gate;
    }

    const emailCheck = validateEmail(input.email);
    if (!emailCheck.ok) {
      endAuthRequest(false);
      return { ok: false, error: emailCheck.error };
    }
    const passwordCheck = validatePassword(input.password);
    if (!passwordCheck.ok) {
      endAuthRequest(false);
      return { ok: false, error: passwordCheck.error };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizeText(input.email).toLowerCase(),
        password: input.password,
      });
      if (error || !data.user) {
        endAuthRequest(true);
        return { ok: false, error: mapAuthError(error ?? 'Correo o contraseña incorrectos.') };
      }
      await this.loadProfile(data.user.id, data.user.email ?? '', data.user.user_metadata);
      endAuthRequest(false);
      return { ok: true };
    } catch (error) {
      endAuthRequest(true);
      return { ok: false, error: mapAuthError(error) };
    }
  }

  async logout(): Promise<void> {
    try {
      await supabase.auth.signOut();
    } catch {
      // sesión local igual
    }
    this.user.set(null);
  }

  async updateProfile(input: {
    name: string;
    email: string;
    bio: string;
    gender: string;
    lookingFor: string;
    password?: string;
    avatar?: File | null;
  }): Promise<ActionResult> {
    const current = this.user();
    if (!current) {
      return { ok: false, error: 'No hay sesión activa.' };
    }
    if (!isSupabaseConfigured) {
      return { ok: false, error: CONFIG_ERROR };
    }

    const nameCheck = validateName(input.name);
    if (!nameCheck.ok) {
      return { ok: false, error: nameCheck.error };
    }
    const emailCheck = validateEmail(input.email);
    if (!emailCheck.ok) {
      return { ok: false, error: emailCheck.error };
    }
    const bioCheck = validateBio(input.bio);
    if (!bioCheck.ok) {
      return { ok: false, error: bioCheck.error };
    }
    if (!validateGender(input.gender)) {
      return { ok: false, error: 'Elige tu género.' };
    }
    if (!validateLookingFor(input.lookingFor)) {
      return { ok: false, error: 'Elige a quién te gustaría conocer.' };
    }

    const name = normalizeText(input.name);
    const email = normalizeText(input.email).toLowerCase();
    const bio = normalizeText(input.bio);
    const gender: Gender = input.gender;
    const lookingFor: LookingFor = input.lookingFor;

    try {
      if (input.password && input.password.length > 0) {
        const passwordCheck = validatePassword(input.password);
        if (!passwordCheck.ok) {
          return { ok: false, error: passwordCheck.error };
        }
        const { error } = await supabase.auth.updateUser({ password: input.password });
        if (error) {
          return { ok: false, error: mapAuthError(error) };
        }
      }

      let avatarUrl = current.avatarUrl;
      if (input.avatar) {
        const uploaded = await this.media.uploadImage({
          bucket: 'avatars',
          userId: current.id,
          file: input.avatar,
        });
        if (!uploaded.ok || !uploaded.url) {
          return { ok: false, error: uploaded.error ?? 'No se pudo subir la foto.' };
        }
        avatarUrl = uploaded.url;
      }

      const { error: authError } = await supabase.auth.updateUser({
        email: email !== current.email ? email : undefined,
        data: { name, bio, avatar_url: avatarUrl, gender, looking_for: lookingFor },
      });
      if (authError) {
        return { ok: false, error: mapAuthError(authError) };
      }

      const { data, error } = await supabase
        .from('profiles')
        .update({
          name,
          email,
          bio,
          avatar_url: avatarUrl,
          gender,
          looking_for: lookingFor,
          updated_at: new Date().toISOString(),
        })
        .eq('id', current.id)
        .select('*')
        .single();

      if (error || !data) {
        return { ok: false, error: mapAuthError(error ?? 'No se pudo actualizar el perfil.') };
      }
      const profile = mapProfile(data);
      if (!profile) {
        return { ok: false, error: 'No se pudo leer el perfil actualizado.' };
      }
      this.user.set(profile);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthError(error) };
    }
  }

  async deleteAccount(): Promise<ActionResult> {
    const current = this.user();
    if (!current) {
      return { ok: false, error: 'No hay sesión activa.' };
    }
    try {
      const { error } = await supabase.rpc('delete_own_account');
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      await supabase.auth.signOut({ scope: 'local' });
      this.user.set(null);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthError(error) };
    }
  }

  private async bootstrap(): Promise<void> {
    try {
      if (!isSupabaseConfigured) {
        this.user.set(null);
        return;
      }
      const { data } = await supabase.auth.getSession();
      const sessionUser = data.session?.user;
      if (!sessionUser) {
        this.user.set(null);
        return;
      }
      await this.loadProfile(
        sessionUser.id,
        sessionUser.email ?? '',
        sessionUser.user_metadata,
      );
      supabase.auth.onAuthStateChange((_event, session) => {
        if (!session?.user) {
          this.user.set(null);
          return;
        }
        void this.loadProfile(session.user.id, session.user.email ?? '', session.user.user_metadata);
      });
    } catch {
      this.user.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  private async loadProfile(
    id: string,
    email: string,
    metadata: Record<string, unknown> | undefined,
  ): Promise<void> {
    const rawName = typeof metadata?.['name'] === 'string' ? metadata['name'] : email.split('@')[0];
    const name = validateName(rawName).ok ? normalizeText(rawName) : 'Usuario';
    const bio = typeof metadata?.['bio'] === 'string' ? normalizeText(metadata['bio']) : '';
    const avatarUrl =
      typeof metadata?.['avatar_url'] === 'string' ? (metadata['avatar_url'] as string) : null;
    const gender = asGender(metadata?.['gender']);
    const lookingFor = asLookingFor(metadata?.['looking_for']);
    const profile =
      (await this.fetchProfile(id)) ??
      (await this.ensureProfile({ id, name, email, bio, avatarUrl, gender, lookingFor }));
    this.user.set(profile);
  }

  private async fetchProfile(id: string): Promise<Profile | null> {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (error || !data) {
      return null;
    }
    return mapProfile(data);
  }

  private async ensureProfile(input: {
    id: string;
    name: string;
    email: string;
    bio: string;
    avatarUrl: string | null;
    gender: Gender;
    lookingFor: LookingFor;
  }): Promise<Profile | null> {
    const existing = await this.fetchProfile(input.id);
    if (existing) {
      const patch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (input.avatarUrl && input.avatarUrl !== existing.avatarUrl) {
        patch['avatar_url'] = input.avatarUrl;
      }
      if (input.bio && input.bio !== existing.bio) {
        patch['bio'] = input.bio;
      }
      if (input.gender !== existing.gender) {
        patch['gender'] = input.gender;
      }
      if (input.lookingFor !== existing.lookingFor) {
        patch['looking_for'] = input.lookingFor;
      }
      if (Object.keys(patch).length > 1) {
        const { data } = await supabase
          .from('profiles')
          .update(patch)
          .eq('id', input.id)
          .select('*')
          .single();
        return mapProfile(data) ?? existing;
      }
      return existing;
    }
    const { data, error } = await supabase
      .from('profiles')
      .insert({
        id: input.id,
        name: validateName(input.name).ok ? clipText(input.name, LIMITS.name.max) : 'Usuario',
        email: input.email,
        bio: clipText(input.bio, LIMITS.bio.max),
        avatar_url: input.avatarUrl,
        gender: input.gender,
        looking_for: input.lookingFor,
      })
      .select('*')
      .single();
    if (error || !data) {
      return null;
    }
    return mapProfile(data);
  }
}
