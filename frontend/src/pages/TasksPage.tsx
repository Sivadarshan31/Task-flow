import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { extractApiError } from "../api/client";
import {
  createTaskApi,
  deleteTaskApi,
  getTasksApi,
  updateTaskApi,
  updateTaskStatusApi,
} from "../api/tasks";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { PriorityBadge } from "../components/PriorityBadge";
import { StatusBadge } from "../components/StatusBadge";
import { TaskDetailModal } from "../components/TaskDetailModal";
import { TaskFormModal } from "../components/TaskFormModal";
import type { Task, TaskPayload, TaskPriority, TaskStatus } from "../types";
import { formatDate, isTaskOverdue } from "../utils/taskHelpers";

export function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const statusFilter = (searchParams.get("status") as TaskStatus | "") || "";
  const priorityFilter = (searchParams.get("priority") as TaskPriority | "") || "";
  const searchQuery = searchParams.get("search") || "";
  const sortBy = (searchParams.get("sort_by") as "due_date" | "created_at") || "created_at";
  const sortOrder = (searchParams.get("sort_order") as "asc" | "desc") || "desc";
  const overdueOnly = searchParams.get("overdue_only") === "true";

  const [searchInput, setSearchInput] = useState(searchQuery);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  // Debounce search input -> URL param
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== searchQuery) {
        updateParam("search", searchInput.trim());
      }
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getTasksApi({
        search: searchQuery || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
        overdue_only: overdueOnly,
      });
      setTasks(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load tasks."));
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter, priorityFilter, sortBy, sortOrder, overdueOnly]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleSaveTask = async (payload: TaskPayload) => {
    if (editingTask) {
      await updateTaskApi(editingTask.id, payload);
    } else {
      await createTaskApi(payload);
    }
    await fetchTasks();
  };

  const handleQuickStatusChange = async (taskId: number, newStatus: TaskStatus) => {
    try {
      const updated = await updateTaskStatusApi(taskId, newStatus);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err) {
      setError(extractApiError(err, "Failed to update task status."));
    }
  };

  const handleQuickPriorityChange = async (taskId: number, newPriority: TaskPriority) => {
    try {
      const updated = await updateTaskApi(taskId, { priority: newPriority });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err) {
      setError(extractApiError(err, "Failed to update task priority."));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTaskApi(deleteTarget.id);
      setTasks((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(extractApiError(err, "Failed to delete task."));
    } finally {
      setDeleting(false);
    }
  };

  const clearAllFilters = () => {
    setSearchInput("");
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters = Boolean(
    searchQuery || statusFilter || priorityFilter || overdueOnly
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            {statusFilter ? `${statusFilter} Tasks` : "All Tasks"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Organize, prioritize, and track your work from start to finish.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingTask(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add Task</span>
        </button>
      </div>

      {/* Search, Filter & Sort Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {/* Search */}
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by title..."
              aria-label="Search tasks by title"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => updateParam("status", e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Statuses</option>
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>

          {/* Priority Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => updateParam("priority", e.target.value)}
            aria-label="Filter by priority"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          {/* Sort By */}
          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(":");
              const next = new URLSearchParams(searchParams);
              next.set("sort_by", field);
              next.set("sort_order", order);
              setSearchParams(next, { replace: true });
            }}
            aria-label="Sort tasks"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="created_at:desc">Newest First</option>
            <option value="created_at:asc">Oldest First</option>
            <option value="due_date:asc">Due Date (Earliest)</option>
            <option value="due_date:desc">Due Date (Latest)</option>
          </select>

          {/* Overdue Toggle */}
          <button
            type="button"
            onClick={() => updateParam("overdue_only", overdueOnly ? "" : "true")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              overdueOnly
                ? "border-rose-300 bg-rose-50 text-rose-700"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <AlertCircle className="h-4 w-4" />
            <span>Overdue</span>
          </button>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              Showing {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
            </span>
            <button
              type="button"
              onClick={clearAllFilters}
              className="font-medium text-indigo-600 hover:text-indigo-700"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Task List */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <ListTodo className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            {hasActiveFilters ? "No matching tasks found" : "No tasks yet"}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            {hasActiveFilters
              ? "Try adjusting your search query or clearing your active filters."
              : "Get started by creating your first task to organize your work."}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3.5">Task</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Priority</th>
                  <th className="px-4 py-3.5">Due Date</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <tr
                      key={task.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="max-w-md px-6 py-4">
                        <button
                          type="button"
                          onClick={() => setDetailTask(task)}
                          className="text-left font-medium text-slate-900 hover:text-indigo-600"
                        >
                          {task.title}
                        </button>
                        {task.description && (
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {task.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <select
                          value={task.status}
                          onChange={(e) =>
                            handleQuickStatusChange(task.id, e.target.value as TaskStatus)
                          }
                          aria-label={`Change status for ${task.title}`}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                          <option value="To Do">To Do</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td className="px-4 py-4">
                        <select
                          value={task.priority}
                          onChange={(e) =>
                            handleQuickPriorityChange(
                              task.id,
                              e.target.value as TaskPriority
                            )
                          }
                          aria-label={`Change priority for ${task.title}`}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                          <option value="Low">Low</option>
                          <option value="Medium">Medium</option>
                          <option value="High">High</option>
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <div className="flex items-center gap-1.5 text-xs">
                          <Calendar
                            className={`h-3.5 w-3.5 ${
                              overdue ? "text-rose-500" : "text-slate-400"
                            }`}
                          />
                          <span
                            className={
                              overdue ? "font-semibold text-rose-600" : "text-slate-600"
                            }
                          >
                            {formatDate(task.due_date)}
                          </span>
                          {overdue && (
                            <span className="ml-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-rose-600">
                              Overdue
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTask(task);
                              setFormOpen(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-indigo-600"
                            aria-label={`Edit ${task.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(task)}
                            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                            aria-label={`Delete ${task.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {tasks.map((task) => {
              const overdue = isTaskOverdue(task);
              return (
                <div
                  key={task.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setDetailTask(task)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <h3 className="text-sm font-semibold text-slate-900">
                        {task.title}
                      </h3>
                      {task.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          {task.description}
                        </p>
                      )}
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTask(task);
                          setFormOpen(true);
                        }}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                        aria-label={`Edit ${task.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(task)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete ${task.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <StatusBadge status={task.status} />
                    <PriorityBadge priority={task.priority} />
                    {overdue && (
                      <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                        Overdue
                      </span>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                    <select
                      value={task.status}
                      onChange={(e) =>
                        handleQuickStatusChange(task.id, e.target.value as TaskStatus)
                      }
                      aria-label={`Change status for ${task.title}`}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
                    >
                      <option value="To Do">To Do</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                    <select
                      value={task.priority}
                      onChange={(e) =>
                        handleQuickPriorityChange(task.id, e.target.value as TaskPriority)
                      }
                      aria-label={`Change priority for ${task.title}`}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5 text-xs">
                    <Calendar
                      className={`h-3.5 w-3.5 ${
                        overdue ? "text-rose-500" : "text-slate-400"
                      }`}
                    />
                    <span className={overdue ? "font-medium text-rose-600" : "text-slate-500"}>
                      {formatDate(task.due_date)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <TaskFormModal
        isOpen={formOpen}
        initialTask={editingTask}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSaveTask}
      />

      <TaskDetailModal
        task={detailTask}
        onClose={() => setDetailTask(null)}
        onEdit={(task) => {
          setEditingTask(task);
          setFormOpen(true);
        }}
        onDelete={(task) => setDeleteTarget(task)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        taskTitle={deleteTarget?.title || ""}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
