import type { Task } from "../types";

export function isTaskOverdue(task: Pick<Task, "due_date" | "status">): boolean {
  if (!task.due_date || task.status === "Completed") return false;
  return new Date(task.due_date).getTime() < Date.now();
}

export function formatDate(iso: string | null): string {
  if (!iso) return "No due date";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function fromDateInputValue(dateStr: string): string | null {
  if (!dateStr) return null;
  // End of selected local day so due dates on "today" aren't immediately overdue at 00:00
  const [y, m, d] = dateStr.split("-").map(Number);
  const localEnd = new Date(y, m - 1, d, 23, 59, 59);
  return localEnd.toISOString();
}
