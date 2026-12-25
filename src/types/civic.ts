export type UserRole = 'citizen' | 'staff' | 'admin';

export type IssueCategory =
  | 'Road Damage / Potholes'
  | 'Water Supply'
  | 'Sewage and Drainage'
  | 'Waste Management'
  | 'Street Lighting'
  | 'Electricity'
  | 'Public Infrastructure'
  | 'Other';

export type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Verified'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected';

export const ISSUE_CATEGORIES: IssueCategory[] = [
  'Road Damage / Potholes',
  'Water Supply',
  'Sewage and Drainage',
  'Waste Management',
  'Street Lighting',
  'Electricity',
  'Public Infrastructure',
  'Other',
];

export const COMPLAINT_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Verified',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

export const COMPLAINT_WORKFLOW_STEPS: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Verified',
  'Assigned',
  'In Progress',
  'Resolved',
];

export const COMPLAINT_PRIORITIES: ComplaintPriority[] = [
  'Low',
  'Medium',
  'High',
  'Urgent',
];

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  role: UserRole;
  city: string;
  state: string;
  departmentId?: string | null;
  departmentName?: string | null;
  isActive: boolean;
  isApproved: boolean;
  notificationsEnabled: boolean;
  createdAt: string;
}

export interface DepartmentRecord {
  id: string;
  departmentId: string;
  name: string;
  description: string;
  email: string;
  phone: string;
  categories: IssueCategory[];
  createdAt: string;
  updatedAt: string;
  // Computed stats returned by API
  staffCount?: number;
  totalComplaints?: number;
  pendingComplaints?: number;
  inProgressComplaints?: number;
  resolvedComplaints?: number;
  avgResolutionHours?: number;
}

export interface AiClassification {
  suggestedCategory: IssueCategory;
  suggestedDepartment: string;
  suggestedPriority: ComplaintPriority;
  spamLikelihood: 'low' | 'medium' | 'high';
  spamReason: string;
  duplicateWarning: boolean;
  duplicateCandidateIds: string[];
  summary: string;
  confidence: number;
  source: 'gemini' | 'rule-based';
  analyzedAt: string;
}

export interface ComplaintHistoryEntry {
  id: string;
  complaintId: string;
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  fromStatus?: ComplaintStatus | null;
  toStatus?: ComplaintStatus | null;
  note: string;
  isInternal: boolean;
  createdAt: string;
}

export interface FeedbackRecord {
  id: string;
  complaintId: string;
  complaintCode: string;
  complaintTitle: string;
  departmentName?: string | null;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  confirmedResolved: boolean;
  createdAt: string;
}

export interface ComplaintRecord {
  id: string;
  complaintId: string;
  userId: string;
  citizenName: string;
  citizenEmail?: string;
  title: string;
  description: string;
  category: IssueCategory;
  departmentId?: string | null;
  departmentName?: string | null;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  location: string;
  area: string;
  latitude: number;
  longitude: number;
  images: string[];
  video?: string | null;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  rejectionReason?: string | null;
  aiClassification?: AiClassification | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
  history?: ComplaintHistoryEntry[];
  feedback?: FeedbackRecord | null;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  complaintId?: string | null;
  complaintCode?: string | null;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'urgent';
  isRead: boolean;
  createdAt: string;
}

export interface PublicStats {
  totalReports: number;
  issuesResolved: number;
  activeIssues: number;
  participatingCitizens: number;
  avgResolutionHours: number;
  satisfactionRate: number;
}

export interface AreaPerformanceItem {
  area: string;
  totalComplaints: number;
  resolvedComplaints: number;
  pendingComplaints: number;
  resolutionRate: number;
  avgResolutionHours: number;
  avgRating: number;
  ratingCount: number;
  speedScore: number;
  feedbackScore: number;
  performanceIndex: number;
  grade: 'A' | 'B' | 'C' | 'D';
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}
