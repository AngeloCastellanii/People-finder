export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface Profile {
  id: string;
  name: string;
  email: string;
  bio: string;
  avatarUrl: string | null;
}

export type FriendshipStatus = 'pending' | 'accepted' | 'rejected' | 'passed';

export interface Friendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  createdAt: string;
}

export interface ChatSummary {
  chatId: string;
  friendshipId: string;
  friend: Profile;
  lastMessage: string | null;
  lastAt: string | null;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  body: string;
  imageUrl: string | null;
  createdAt: string;
}
