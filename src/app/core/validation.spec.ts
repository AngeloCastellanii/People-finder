import { describe, expect, it } from 'vitest';

import {
  asGender,
  asLookingFor,
  validateEmail,
  validateGender,
  validateLookingFor,
  validateMessage,
  validateName,
  validatePassword,
} from './validation';

describe('validation', () => {
  it('validateName rejects short and long names', () => {
    expect(validateName('A').ok).toBe(false);
    expect(validateName('Ana').ok).toBe(true);
    expect(validateName('x'.repeat(61)).ok).toBe(false);
  });

  it('validateEmail accepts common addresses', () => {
    expect(validateEmail('demo01@circulo.test').ok).toBe(true);
    expect(validateEmail('malo').ok).toBe(false);
    expect(validateEmail('a@b').ok).toBe(false);
  });

  it('validatePassword enforces length', () => {
    expect(validatePassword('12345').ok).toBe(false);
    expect(validatePassword('Prueba123').ok).toBe(true);
  });

  it('validateGender and lookingFor', () => {
    expect(validateGender('female')).toBe(true);
    expect(validateGender('nope')).toBe(false);
    expect(validateLookingFor('both')).toBe(true);
    expect(validateLookingFor('todos')).toBe(false);
    expect(asGender('male')).toBe('male');
    expect(asGender('???')).toBe('other');
    expect(asLookingFor('female')).toBe('female');
    expect(asLookingFor(null)).toBe('both');
  });

  it('validateMessage allows image-only', () => {
    expect(validateMessage('', true).ok).toBe(true);
    expect(validateMessage('', false).ok).toBe(false);
    expect(validateMessage('hola', false).ok).toBe(true);
  });
});
