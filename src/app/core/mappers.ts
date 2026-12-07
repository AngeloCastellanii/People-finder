import type { ChatMessage, Friendship, FriendshipStatus, Profile } from './models';
import { asGender, asLookingFor } from './validation';

function asStatus(value: unknown): FriendshipStatus | null {
  return value === 'pending' ||
    value === 'accepted' ||
    value === 'rejected' ||
    value === 'passed'
    ? value
    : null;
}

export function mapProfile(row: Record<string, unknown> | null | undefined): Profile | null {
  if (!row || typeof row['id'] !== 'string') {
    return null;
  }
  return {
    id: row['id'],
    name: typeof row['name'] === 'string' ? row['name'] : 'Usuario',
    email: typeof row['email'] === 'string' ? row['email'] : '',
    bio: typeof row['bio'] === 'string' ? row['bio'] : '',
    avatarUrl: typeof row['avatar_url'] === 'string' ? row['avatar_url'] : null,
    gender: asGender(row['gender']),
    lookingFor: asLookingFor(row['looking_for']),
  };
}

export function mapFriendship(row: Record<string, unknown> | null | undefined): Friendship | null {
  if (!row || typeof row['id'] !== 'string') {
    return null;
  }
  const status = asStatus(row['status']);
  if (
    typeof row['requester_id'] !== 'string' ||
    typeof row['addressee_id'] !== 'string' ||
    !status
  ) {
    return null;
  }
  return {
    id: row['id'],
    requesterId: row['requester_id'],
    addresseeId: row['addressee_id'],
    status,
    createdAt: typeof row['created_at'] === 'string' ? row['created_at'] : '',
  };
}

export function mapMessage(row: Record<string, unknown> | null | undefined): ChatMessage | null {
  if (!row || typeof row['id'] !== 'string' || typeof row['chat_id'] !== 'string') {
    return null;
  }
  return {
    id: row['id'],
    chatId: row['chat_id'],
    senderId: typeof row['sender_id'] === 'string' ? row['sender_id'] : '',
    body: typeof row['body'] === 'string' ? row['body'] : '',
    imageUrl: typeof row['image_url'] === 'string' ? row['image_url'] : null,
    createdAt: typeof row['created_at'] === 'string' ? row['created_at'] : '',
  };
}
