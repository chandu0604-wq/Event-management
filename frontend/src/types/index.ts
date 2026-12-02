export type UserRole = "super_admin" | "college_admin" | "organizer" | "teacher" | "student";

export type EventType = "hackathon" | "workshop" | "seminar" | "symposium" | "tech_talk" | "cultural";

export type RegistrationStatus = "registered" | "attended" | "cancelled";

export type MemberInviteStatus = "pending" | "accepted" | "declined";

export type NotificationType = "team_invite" | "schedule_change" | "submission" | "certificate" | "system";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  college_id?: number | null;
  dept_id?: number | null;
  college_name?: string | null;
  dept_name?: string | null;
  dept_code?: string | null;
  roll_no?: string | null;
  year?: number | null;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface College {
  id: number;
  name: string;
  code: string;
  location: string;
  created_at: string;
}

export interface Department {
  id: number;
  name: string;
  code: string;
  college_id: number;
  college_name?: string | null;
  created_at: string;
}

export interface Venue {
  id: number;
  name: string;
  capacity: number;
  location: string;
  amenities?: string | null;
  college_id: number;
  college_name?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface EventItem {
  id: number;
  name: string;
  description: string;
  type: EventType;
  event_date: string;
  start_time: string;
  end_time: string;
  registration_deadline: string;
  venue_id: number;
  venue_name?: string | null;
  venue_location?: string | null;
  capacity: number;
  registered_count: number;
  spots_left: number;
  closing_soon: boolean;
  is_registered: boolean;
  dept_id: number;
  dept_name?: string | null;
  dept_code?: string | null;
  college_id: number;
  college_name?: string | null;
  organizer_id: number;
  organizer_name?: string | null;
  banner_url?: string | null;
  is_published: boolean;
  hackathon_id?: number | null;
  created_at: string;
}

export interface EventListResponse {
  items: EventItem[];
  total: number;
  page: number;
  limit: number;
}

export interface RegistrationItem {
  id: number;
  user_id: number;
  user_name?: string | null;
  user_email?: string | null;
  roll_no?: string | null;
  dept_code?: string | null;
  event_id: number;
  event_name?: string | null;
  event_type?: EventType | null;
  event_date?: string | null;
  venue_name?: string | null;
  team_id?: number | null;
  team_name?: string | null;
  status: RegistrationStatus;
  registered_at: string;
  attended_at?: string | null;
}

export interface TeamMember {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  roll_no?: string | null;
  dept_code?: string | null;
  invite_status: MemberInviteStatus;
  created_at: string;
  responded_at?: string | null;
}

export interface Team {
  id: number;
  name: string;
  event_id: number;
  event_name?: string | null;
  leader_id: number;
  leader_name?: string | null;
  invite_status: "open" | "locked" | "disbanded";
  members: TeamMember[];
  created_at: string;
}

export interface ProblemStatement {
  id: number;
  hackathon_id: number;
  code: string;
  title: string;
  description: string;
  track: string;
  difficulty: string;
}

export interface HackathonDetail {
  id: number;
  event_id: number;
  event_name: string;
  event_date: string;
  venue_name?: string | null;
  dept_name?: string | null;
  min_team_size: number;
  max_team_size: number;
  submission_deadline: string;
  rules?: string | null;
  problem_statements: ProblemStatement[];
  submissions_count: number;
}

export interface ScoreItem {
  id: number;
  submission_id: number;
  judge_id: number;
  judge_name?: string | null;
  innovation_score: number;
  technical_score: number;
  impact_score: number;
  presentation_score: number;
  total_score: number;
  feedback?: string | null;
  scored_at: string;
}

export interface SubmissionItem {
  id: number;
  hackathon_id: number;
  team_id: number;
  team_name?: string | null;
  problem_statement_id?: number | null;
  problem_code?: string | null;
  problem_title?: string | null;
  title: string;
  description: string;
  github_url: string;
  presentation_url?: string | null;
  demo_url?: string | null;
  average_score?: number | null;
  scores_count: number;
  scores: ScoreItem[];
  submitted_at: string;
  updated_at: string;
}

export interface LeaderboardEntry {
  rank: number;
  team_id: number;
  team_name: string;
  submission_id: number;
  project_title: string;
  problem_code?: string | null;
  track?: string | null;
  github_url: string;
  average_score: number;
  judges_count: number;
  innovation_avg: number;
  technical_avg: number;
  impact_avg: number;
  presentation_avg: number;
}

export interface GalleryItem {
  id: number;
  media_url: string;
  caption?: string | null;
  event_id: number;
  event_name?: string | null;
  dept_id: number;
  dept_code?: string | null;
  dept_name?: string | null;
  uploaded_by_id?: number | null;
  uploaded_by_name?: string | null;
  admin_approved: boolean;
  created_at: string;
}

export interface CertificateItem {
  id: number;
  certificate_uid: string;
  user_id: number;
  user_name?: string | null;
  roll_no?: string | null;
  event_id: number;
  event_name?: string | null;
  event_date?: string | null;
  college_name?: string | null;
  dept_name?: string | null;
  role_label: string;
  issued_at: string;
}

export interface CertificateVerifyResult {
  valid: boolean;
  certificate_uid: string;
  recipient_name: string;
  roll_no?: string | null;
  event_name: string;
  event_date: string;
  college_name: string;
  dept_name: string;
  role_label: string;
  issued_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: NotificationType;
  link?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface PublicStats {
  total_events: number;
  total_hackathons: number;
  total_registrations: number;
  total_departments: number;
  total_colleges: number;
  total_submissions: number;
  closing_soon_count: number;
}

export interface DashboardAnalytics {
  summary: {
    total_events: number;
    total_registrations: number;
    total_capacity: number;
    overall_fill_rate: number;
    total_users: number;
    total_venues: number;
    pending_gallery: number;
    my_registrations: number;
    my_certificates: number;
    my_teams: number;
  };
  reg_vs_capacity: Array<{
    event_id: number;
    name: string;
    full_name: string;
    registered: number;
    capacity: number;
    utilization: number;
  }>;
  category_breakdown: Array<{ category: string; count: number }>;
  dept_stats: Array<{ dept: string; events: number; registrations: number }>;
}
