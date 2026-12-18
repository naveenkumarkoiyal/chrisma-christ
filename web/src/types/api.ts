export type GroupStatus = 'OPEN' | 'SHUFFLING' | 'LOCKED';
export type MemberRole = 'OWNER' | 'MEMBER';
export type SenderRole = 'SANTA' | 'RECIPIENT';
export type MessageStatus = 'SENT' | 'DELIVERED' | 'READ';
export type NotificationType =
  | 'GROUP_INVITE'
  | 'MEMBER_JOINED'
  | 'SHUFFLE_COMPLETED'
  | 'NEW_SECRET_MESSAGE'
  | 'GROUP_RESET';

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  wishlist_notes: string | null;
  created_at: string;
}

export interface AuthTokenResponse {
  user: UserProfile;
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface GroupSummary {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  status: GroupStatus;
  is_locked: boolean;
  member_count: number;
  my_role: MemberRole;
  budget_limit: string | null;
  currency: string;
  exchange_date: string | null;
  shuffled_at: string | null;
  created_at: string;
}

export interface GroupDetail extends GroupSummary {
  active_invite_code: string | null;
  active_invite_link: string | null;
  can_shuffle: boolean;
}

export interface MemberSummary {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  role: MemberRole;
  joined_at: string;
}

export interface InvitationOut {
  id: string;
  group_id: string;
  code: string;
  invite_link: string;
  max_uses: number | null;
  use_count: number;
  expires_at: string | null;
  is_revoked: boolean;
  created_at: string;
}

export interface ShuffleValidation {
  group_id: string;
  can_shuffle: boolean;
  member_count: number;
  min_required: number;
  status: GroupStatus;
  reason: string | null;
}

export interface ShuffleResponse {
  group_id: string;
  status: GroupStatus;
  is_locked: boolean;
  shuffled_at: string;
  participant_count: number;
  message: string;
}

export interface MyAssignment {
  group_id: string;
  group_name: string;
  recipient_id: string;
  recipient_display_name: string;
  recipient_avatar_url: string | null;
  recipient_bio: string | null;
  recipient_wishlist_notes: string | null;
  conversation_id: string;
  revealed_at: string | null;
}

export interface Counterparty {
  display_name: string;
  avatar_url: string | null;
  role: SenderRole;
}

export interface MaskedMessage {
  id: string;
  conversation_id: string;
  sender_role: SenderRole;
  sender_display_name: string;
  is_mine: boolean;
  body: string;
  status: MessageStatus;
  delivered_at: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  group_id: string;
  group_name: string;
  my_role: SenderRole;
  counterparty: Counterparty;
  unread_count: number;
  last_message_preview: string | null;
  last_message_at: string | null;
  created_at: string;
}

export interface MessagePage {
  conversation_id: string;
  my_role: SenderRole;
  counterparty: Counterparty;
  messages: MaskedMessage[];
  has_more: boolean;
}

export interface NotificationItem {
  id: string;
  group_id: string | null;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, string>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}
