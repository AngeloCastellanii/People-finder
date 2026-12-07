import { LIMITS } from './limits';
import type { Gender, LookingFor } from './models';
import { normalizeText } from './text';

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

const EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function validateName(value: string): ValidationResult {
  const name = normalizeText(value);
  if (name.length < LIMITS.name.min) {
    return { ok: false, error: `El nombre debe tener al menos ${LIMITS.name.min} caracteres.` };
  }
  if (name.length > LIMITS.name.max) {
    return { ok: false, error: `El nombre no puede superar ${LIMITS.name.max} caracteres.` };
  }
  return { ok: true };
}

export function validateEmail(value: string): ValidationResult {
  const email = normalizeText(value).toLowerCase();
  if (email.length < LIMITS.email.min) {
    return { ok: false, error: 'Ingresa un correo válido.' };
  }
  if (email.length > LIMITS.email.max) {
    return { ok: false, error: `El correo no puede superar ${LIMITS.email.max} caracteres.` };
  }
  if (!email.includes('@') || !EMAIL_REGEX.test(email)) {
    return {
      ok: false,
      error: 'Ingresa un correo válido (ej: tu@correo.com).',
    };
  }
  return { ok: true };
}

export function validatePassword(value: string): ValidationResult {
  if (value.length < LIMITS.password.min) {
    return {
      ok: false,
      error: `La contraseña debe tener al menos ${LIMITS.password.min} caracteres.`,
    };
  }
  if (value.length > LIMITS.password.max) {
    return {
      ok: false,
      error: `La contraseña no puede superar ${LIMITS.password.max} caracteres.`,
    };
  }
  return { ok: true };
}

export function validateBio(value: string): ValidationResult {
  const bio = normalizeText(value);
  if (bio.length > LIMITS.bio.max) {
    return { ok: false, error: `La bio no puede superar ${LIMITS.bio.max} caracteres.` };
  }
  return { ok: true };
}

export function validateGender(value: string): value is Gender {
  return value === 'female' || value === 'male' || value === 'other';
}

export function validateLookingFor(value: string): value is LookingFor {
  return value === 'female' || value === 'male' || value === 'both';
}

export function asGender(value: unknown): Gender {
  return validateGender(String(value ?? '')) ? (value as Gender) : 'other';
}

export function asLookingFor(value: unknown): LookingFor {
  return validateLookingFor(String(value ?? '')) ? (value as LookingFor) : 'both';
}

export function validateMessage(value: string, hasImage: boolean): ValidationResult {
  const body = normalizeText(value);
  if (!body && !hasImage) {
    return { ok: false, error: 'Escribe un mensaje o adjunta una imagen.' };
  }
  if (body.length > LIMITS.message.max) {
    return { ok: false, error: `El mensaje no puede superar ${LIMITS.message.max} caracteres.` };
  }
  return { ok: true };
}

export function clipText(value: string, max: number): string {
  const text = normalizeText(value);
  return text.length > max ? text.slice(0, max).trim() : text;
}

export function validateImageFile(file: File | null | undefined): ValidationResult {
  if (!file) {
    return { ok: false, error: 'Elige una imagen.' };
  }
  if (!file.type.startsWith('image/')) {
    return { ok: false, error: 'Solo se permiten imágenes.' };
  }
  if (file.size > LIMITS.imageBytes) {
    return { ok: false, error: 'La imagen no puede superar 5 MB.' };
  }
  return { ok: true };
}
