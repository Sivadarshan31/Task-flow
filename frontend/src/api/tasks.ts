import { apiClient } from "./client";
import type { Task, TaskPayload, TaskQueryParams, TaskStatus } from "../types";

export async function getTasksApi(params: TaskQueryParams = {}): Promise<Task[]> {
  const query: Record<string, string | boolean> = {};
  if (params.search?.trim()) query.search = params.search.trim();
  if (params.status) query.status = params.status;
  if (params.priority) query.priority = params.priority;
  if (params.sort_by) query.sort_by = params.sort_by;
  if (params.sort_order) query.sort_order = params.sort_order;
  if (params.overdue_only) query.overdue_only = true;

  const { data } = await apiClient.get<Task[]>("/api/tasks", { params: query });
  return data;
}

export async function getTaskByIdApi(taskId: number): Promise<Task> {
  const { data } = await apiClient.get<Task>(`/api/tasks/${taskId}`);
  return data;
}

export async function createTaskApi(payload: TaskPayload): Promise<Task> {
  const { data } = await apiClient.post<Task>("/api/tasks", payload);
  return data;
}

export async function updateTaskApi(
  taskId: number,
  payload: Partial<TaskPayload>
): Promise<Task> {
  const { data } = await apiClient.put<Task>(`/api/tasks/${taskId}`, payload);
  return data;
}

export async function updateTaskStatusApi(
  taskId: number,
  status: TaskStatus
): Promise<Task> {
  const { data } = await apiClient.patch<Task>(`/api/tasks/${taskId}/status`, {
    status,
  });
  return data;
}

export async function deleteTaskApi(taskId: number): Promise<void> {
  await apiClient.delete(`/api/tasks/${taskId}`);
}
