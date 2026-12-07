import { Injectable } from '@angular/core';

import { mapAuthError } from './auth-errors';
import type { ActionResult } from './models';
import { isSupabaseConfigured, supabase } from './supabase';
import { validateImageFile } from './validation';

@Injectable({ providedIn: 'root' })
export class MediaService {
  async uploadImage(input: {
    bucket: 'avatars' | 'chat-images';
    userId: string;
    file: File;
  }): Promise<ActionResult & { url?: string }> {
    if (!isSupabaseConfigured) {
      return { ok: false, error: 'Supabase no está configurado.' };
    }
    const check = validateImageFile(input.file);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const ext = (input.file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${input.userId}/${Date.now()}-${crypto.randomUUID()}.${ext || 'jpg'}`;

    try {
      const { error } = await supabase.storage.from(input.bucket).upload(path, input.file, {
        cacheControl: '3600',
        upsert: false,
        contentType: input.file.type,
      });
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      const { data } = supabase.storage.from(input.bucket).getPublicUrl(path);
      return { ok: true, url: data.publicUrl };
    } catch (error) {
      return { ok: false, error: mapAuthError(error) };
    }
  }
}
