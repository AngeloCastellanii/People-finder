import { describe, expect, it } from 'vitest';

import { mapFriendship, mapMessage, mapProfile } from './mappers';

describe('mappers', () => {
  it('mapProfile maps gender and looking_for', () => {
    const profile = mapProfile({
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Ana',
      email: 'ana@test.com',
      bio: 'hola',
      avatar_url: 'https://example.com/a.png',
      gender: 'female',
      looking_for: 'both',
    });
    expect(profile).toEqual({
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Ana',
      email: 'ana@test.com',
      bio: 'hola',
      avatarUrl: 'https://example.com/a.png',
      gender: 'female',
      lookingFor: 'both',
    });
  });

  it('mapProfile defaults unknown preference fields', () => {
    const profile = mapProfile({
      id: '11111111-1111-1111-1111-111111111111',
      name: 'X',
      email: 'x@test.com',
    });
    expect(profile?.gender).toBe('other');
    expect(profile?.lookingFor).toBe('both');
  });

  it('mapFriendship and mapMessage reject incomplete rows', () => {
    expect(mapFriendship({ id: '1' })).toBeNull();
    expect(mapMessage({ id: '1' })).toBeNull();
    expect(
      mapFriendship({
        id: '1',
        requester_id: 'a',
        addressee_id: 'b',
        status: 'pending',
        created_at: '2026-01-01',
      }),
    ).toMatchObject({ status: 'pending' });
  });
});
