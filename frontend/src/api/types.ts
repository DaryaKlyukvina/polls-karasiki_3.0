// Типы ответов API (по backend/openapi.yaml)
export type Role = "user" | "moderator" | "admin";
export type PollStatus = "draft" | "active" | "finished";
export type AccessMode = "anonymous" | "registered";
export type Visibility = "public" | "link";
export type QuestionType = "single" | "multiple" | "scale";

export interface PublicUser {
  id: number;
  nickname: string;
  avatar_url: string | null;
  created_at: string;
}

export interface Profile extends PublicUser {
  email: string;
  role: Role;
  is_banned: boolean;
  polls_count: number;
  warnings_count: number;
}

export interface Tokens {
  access: string;
  refresh: string;
}

export interface AuthResult extends Tokens {
  profile: Profile;
}

export interface Option {
  id: number;
  text: string;
  position: number;
}

export interface Question {
  id: number;
  text: string;
  type: QuestionType;
  min_choices: number;
  max_choices: number;
  position: number;
  options: Option[];
}

export interface TopOption {
  text: string;
  votes: number;
  percent: number;
}

export interface PollSummary {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  status: PollStatus;
  access_mode: AccessMode;
  visibility: Visibility;
  author: PublicUser;
  responses_count: number;
  questions_count: number;
  top_option: TopOption | null;
  created_at: string;
  ends_at: string | null;
}

export interface MyAnswer {
  question_id: number;
  option_ids: number[];
}

export interface PollDetail extends PollSummary {
  allow_revote: boolean;
  comments_enabled: boolean;
  starts_at: string | null;
  max_votes: number | null;
  updated_at: string;
  published_at: string | null;
  finished_at: string | null;
  questions: Question[];
  can_vote: boolean;
  has_voted: boolean;
  my_answers: MyAnswer[];
  results_available: boolean;
}

export interface OptionResult {
  id: number;
  text: string;
  votes: number;
  percent: number;
}

export interface QuestionResult {
  id: number;
  text: string;
  type: QuestionType;
  options: OptionResult[];
}

export interface Results {
  total_responses: number;
  questions: QuestionResult[];
}

export interface Page<T> {
  items: T[];
  total: number;
  has_more: boolean;
}

export interface Comment {
  id: number;
  poll_id: number;
  author: PublicUser;
  parent_id: number | null;
  text: string;
  likes_count: number;
  created_at: string;
  updated_at: string;
}

export interface Report {
  id: number;
  reporter_id: number;
  reporter: PublicUser;
  poll_id: number | null;
  comment_id: number | null;
  poll_slug: string;
  poll_title: string;
  comment_text: string | null;
  target_user: PublicUser;
  reason: string;
  status: "new" | "accepted" | "rejected";
  reviewed_by: number | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface WarningItem {
  id: number;
  user_id: number;
  moderator_id: number | null;
  reason: string;
  created_at: string;
}

export interface BanItem {
  id: number;
  user_id: number;
  banned_by: number | null;
  is_auto: boolean;
  reason: string | null;
  banned_at: string;
  unbanned_at: string | null;
}

export interface Voter {
  user: PublicUser;
  answers: MyAnswer[];
}

export interface QuestionInput {
  text: string;
  type: QuestionType;
  min_choices?: number;
  max_choices?: number;
  options?: { text: string }[];
}

export interface PollInput {
  title: string;
  description?: string | null;
  access_mode: AccessMode;
  visibility: Visibility;
  allow_revote: boolean;
  comments_enabled: boolean;
  ends_at?: string | null;
  max_votes?: number | null;
  questions: QuestionInput[];
}
