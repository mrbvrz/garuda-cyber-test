export interface ApiMessagePayload {
  header: string;
  body: string;
}

export type ApiMessageValue = string | ApiMessagePayload;

export interface Rfc9457Fields {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
}

export interface ApiMessageFields extends Rfc9457Fields {
  header?: string;
  body?: string;
  message?: ApiMessageValue;
}

export type UserRole = "admin" | "author";

export type UserStatus = "active" | "invited" | "pending_approval" | "inactive";

export interface User {
  id: number;
  name: string;
  email: string;
  role?: UserRole;
  status?: UserStatus;
  avatar?: string | null;
  bio?: string;
  job_title?: string;
  email_verified_at?: string | null;
  invitation_sent_at?: string | null;
  invitation_expires_at?: string | null;
  approved_at?: string | null;
  last_login_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AuthResponse extends ApiMessageFields {
  message?: ApiMessageValue;
  user: User;
  token: string;
}

export interface RegisterResponse extends ApiMessageFields {
  message?: ApiMessageValue;
  user: User;
  token?: string;
  requires_approval?: boolean;
}

export interface ApiErrorResponse extends ApiMessageFields {
  errors?: Record<string, string[]>;
}

export interface ApiStatusResponse extends ApiMessageFields {
  message?: ApiMessageValue;
}

export type PostStatus = "published" | "draft" | "scheduled";

export interface DailyViewPoint {
  date: string;
  label: string;
  views: number;
  my_views?: number;
}

export interface PostItem {
  id: string;
  user_id: number;
  title: string;
  slug?: string;
  subtitle?: string | null;
  content: string;
  header_image: string | null;
  category: string | null;
  tags: string[];
  meta_title: string | null;
  meta_description: string | null;
  status: PostStatus;
  raw_status: PostStatus;
  is_scheduled: boolean;
  published_at: string | null;
  views_count: number;
  reading_time_minutes: number;
  is_owner: boolean;
  user?: User;
  daily_views?: DailyViewPoint[];
  created_at: string;
  updated_at: string;
}

export interface PostPayload {
  id?: string;
  title: string;
  subtitle?: string | null;
  content: string;
  header_image?: string | null;
  category?: string | null;
  tags?: string[] | null;
  meta_title?: string | null;
  meta_description?: string | null;
  status?: PostStatus;
  published_at?: string | null;
}

export interface PaginationLinks {
  first: string | null;
  last: string | null;
  prev: string | null;
  next: string | null;
}

export interface PaginationMeta {
  current_page: number;
  from: number | null;
  last_page: number;
  per_page: number;
  to: number | null;
  total: number;
}

export interface PaginatedPostsResponse {
  data: PostItem[];
  links: PaginationLinks;
  meta: PaginationMeta;
}

export interface SinglePostResponse extends ApiMessageFields {
  data: PostItem;
}

export interface MutatePostResponse extends ApiMessageFields {
  message: ApiMessageValue;
  data: PostItem;
}

export type PostSortOrder = "latest" | "oldest" | "popular";

export interface PostQueryFilters {
  search?: string;
  mine?: boolean;
  sort?: PostSortOrder;
  status?: PostStatus | "all";
  authorId?: number;
}

export interface AuthorDirectoryItem extends User {
  posts_count?: number;
  is_current_user?: boolean;
  is_online?: boolean;
}

export interface UsersDirectorySummary {
  total_users: number;
  active_users: number;
  pending_approval_users: number;
  invited_users: number;
  inactive_users?: number;
  admin_users: number;
  author_users: number;
}

export interface UserQueryFilters {
  search?: string;
  status?: UserStatus | "all";
  role?: UserRole | "all";
  sort?: "default" | "priority" | "latest";
}

export interface MutateUserResponse extends ApiStatusResponse {
  user: AuthorDirectoryItem;
  activation_url?: string;
}

export interface DashboardTotalPosts {
  total_posts: number;
  scheduled_posts: number;
  draft_posts: number;
}

export interface DashboardMyPosts {
  my_posts: number;
  my_published_posts: number;
}

export interface DashboardViews {
  total_views: number;
  my_views: number;
  today_views: number;
}

export interface DashboardUsersCount {
  total_users: number;
}

export interface DashboardDailyViews {
  daily_views: DailyViewPoint[];
}

export interface DashboardAuthors {
  authors: AuthorDirectoryItem[];
}

export interface DashboardMyArchive {
  my_posts: number;
  my_published_posts: number;
  my_draft_posts: number;
  my_scheduled_posts: number;
}

export interface DashboardStatusCounts {
  published_posts: number;
  draft_posts: number;
  scheduled_posts: number;
}

export interface DashboardRecentPosts {
  recent_posts: PostItem[];
}

export interface DashboardTopPosts {
  top_posts: PostItem[];
}

export interface PaginatedUsersResponse {
  data: AuthorDirectoryItem[];
  links: PaginationLinks;
  meta: PaginationMeta;
  summary?: UsersDirectorySummary;
}

export type ActivityCategory = "auth" | "profile" | "post" | "user_management";

export interface ActivityLogActor {
  id: number;
  name: string;
  email: string;
  role?: UserRole;
  avatar?: string | null;
}

export interface ActivityLogItem {
  id: number;
  user_id: number | null;
  target_user_id: number | null;
  actor_name: string;
  actor_email: string | null;
  actor?: ActivityLogActor | null;
  target_user?: {
    id: number;
    name: string;
    email: string;
  } | null;
  category: ActivityCategory;
  action: string;
  description: string;
  subject_type: string | null;
  subject_id: string | number | null;
  metadata?: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

export interface ActivityLogSummary {
  total_logs: number;
  today_logs: number;
  auth_logs: number;
  profile_logs: number;
  post_logs: number;
  user_management_logs: number;
}

export interface ActivityLogQueryFilters {
  category?: ActivityCategory | "all";
  action?: string;
  user_id?: number | "all";
  search?: string;
}

export interface PaginatedActivityLogsResponse {
  data: ActivityLogItem[];
  links: PaginationLinks;
  meta: PaginationMeta;
  summary?: ActivityLogSummary;
  actors?: ActivityLogActor[];
}

export interface ProfileLoginHistoryItem {
  id: number;
  action: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string | null;
}

export interface ProfileLoginHistoryResponse {
  data: ProfileLoginHistoryItem[];
}
