export type TaskStatus = "To Do" | "In Progress" | "Completed";
export type TaskPriority = "Low" | "Medium" | "High";

export interface User {
  id: number;
  full_name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  user_id: number;
}

export interface TaskPayload {
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date?: string | null;
}

export interface TaskQueryParams {
  search?: string;
  status?: TaskStatus | "";
  priority?: TaskPriority | "";
  sort_by?: "due_date" | "created_at";
  sort_order?: "asc" | "desc";
  overdue_only?: boolean;
}

export interface PriorityBreakdown {
  low: number;
  medium: number;
  high: number;
}

export interface DashboardStats {
  total_tasks: number;
  pending_tasks: number;
  in_progress_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  completion_percentage: number;
  priority_breakdown: PriorityBreakdown;
  recent_tasks: Task[];
  upcoming_deadlines: Task[];
}
