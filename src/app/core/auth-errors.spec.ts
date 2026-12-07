import { describe, expect, it } from 'vitest';

import { mapAuthError } from './auth-errors';

describe('mapAuthError', () => {
  it('maps invalid credentials', () => {
    expect(mapAuthError({ message: 'Invalid login credentials' })).toContain('incorrectos');
  });

  it('maps rate limits', () => {
    expect(mapAuthError({ message: 'rate limit', status: 429 })).toContain('Demasiados');
  });

  it('maps network failures', () => {
    expect(mapAuthError({ message: 'Failed to fetch' })).toContain('conexión');
  });
});
