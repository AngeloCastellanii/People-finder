import { describe, expect, it } from 'vitest';

import { genderLabel, isMutualMatch, lookingForLabel, prefersGender } from './matching';

describe('matching', () => {
  it('prefersGender accepts both or exact gender', () => {
    expect(prefersGender('both', 'female')).toBe(true);
    expect(prefersGender('both', 'male')).toBe(true);
    expect(prefersGender('female', 'female')).toBe(true);
    expect(prefersGender('female', 'male')).toBe(false);
    expect(prefersGender('male', 'other')).toBe(false);
  });

  it('isMutualMatch requires reciprocal preference', () => {
    expect(
      isMutualMatch(
        { gender: 'female', lookingFor: 'male' },
        { gender: 'male', lookingFor: 'female' },
      ),
    ).toBe(true);

    expect(
      isMutualMatch(
        { gender: 'female', lookingFor: 'both' },
        { gender: 'male', lookingFor: 'both' },
      ),
    ).toBe(true);

    expect(
      isMutualMatch(
        { gender: 'female', lookingFor: 'female' },
        { gender: 'male', lookingFor: 'female' },
      ),
    ).toBe(false);

    expect(
      isMutualMatch(
        { gender: 'other', lookingFor: 'both' },
        { gender: 'female', lookingFor: 'both' },
      ),
    ).toBe(true);
  });

  it('labels are in Spanish', () => {
    expect(genderLabel('female')).toBe('Mujer');
    expect(genderLabel('male')).toBe('Hombre');
    expect(genderLabel('other')).toBe('Otro');
    expect(lookingForLabel('both')).toBe('Ambos');
    expect(lookingForLabel('female')).toBe('Mujeres');
    expect(lookingForLabel('male')).toBe('Hombres');
  });
});
