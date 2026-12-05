import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CircleDashed,
  Clock,
  ListTodo,
  Plus,
} from "lucide-react";
import { Link } from "react-router-dom";
import { extractApiError } from "../api/client";
import { getDashboardStatsApi } from "../api/dashboard";
import { createTaskApi, deleteTaskApi, updateTaskApi } from "../api/tasks";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { PriorityBadge } from "../components/PriorityBadge";
import { StatusBadge } from "../components/StatusBadge";
import { TaskDetailModal } from "../components/TaskDetailModal";
import { TaskFormModal } from "../components/TaskFormModal";
import { useAuth } from "../context/AuthContext";
import type { DashboardStats, Task, TaskPayload } from "../types";
import { formatDate, isTaskOverdue } from "../utils/taskHelpers";

export function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      setError(null);
      const data = await getDashboardStatsApi();
      setStats(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load dashboard statistics."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleSaveTask = async (payload: TaskPayload) => {
    if (editingTask) {
      await updateTaskApi(editingTask.id, payload);
    } else {
      await createTaskApi(payload);
    }
    await loadStats();
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTaskApi(deleteTarget.id);
      setDeleteTarget(null);
      await loadStats();
    } catch (err) {
      setError(extractApiError(err, "Failed to delete task."));
    } finally {
      setDeleting(false);
    }
  };

  const firstName = user?.full_name.split(" ")[0] || "there";

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-white border border-slate-200" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl bg-white border border-slate-200" />
      </div>
    );
  }

  const statCards = [
    {
      label: "Total Tasks",
      value: stats?.total_tasks ?? 0,
      icon: ListTodo,
      iconBg: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Pending (To Do)",
      value: stats?.pending_tasks ?? 0,
      icon: CircleDashed,
      iconBg: "bg-slate-100 text-slate-600",
    },
    {
      label: "In Progress",
      value: stats?.in_progress_tasks ?? 0,
      icon: Clock,
      iconBg: "bg-sky-50 text-sky-600",
    },
    {
      label: "Completed",
      value: stats?.completed_tasks ?? 0,
      icon: CheckCircle2,
      iconBg: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Overdue",
      value: stats?.overdue_tasks ?? 0,
      icon: AlertCircle,
      iconBg: "bg-rose-50 text-rose-600",
      highlight: (stats?.overdue_tasks ?? 0) > 0,
    },
  ];

  const total = stats?.total_tasks ?? 0;
  const pct = stats?.completion_percentage ?? 0;
  const todoPct = total > 0 ? Math.round(((stats?.pending_tasks ?? 0) / total) * 100) : 0;
  const inProgressPct =
    total > 0 ? Math.round(((stats?.in_progress_tasks ?? 0) / total) * 100) : 0;
  const completedPct =
    total > 0 ? Math.round(((stats?.completed_tasks ?? 0) / total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Welcome back, {firstName}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Here is an overview of your current workload and upcoming deadlines.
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
          <span>New Task</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-xl border bg-white p-5 shadow-sm ${
                card.highlight ? "border-rose-200" : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <div className={`rounded-lg p-2 ${card.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p
                className={`mt-3 text-2xl font-bold tracking-tight ${
                  card.highlight ? "text-rose-600" : "text-slate-900"
                }`}
              >
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Progress & Priority Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Completion Progress</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {stats?.completed_tasks ?? 0} of {total} tasks completed
              </p>
            </div>
            <span className="text-2xl font-bold text-indigo-600">{pct}%</span>
          </div>

          {/* Main completion bar */}
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Stacked status distribution */}
          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Status Distribution</span>
              <span>{total} total</span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              {completedPct > 0 && (
                <div
                  className="bg-emerald-500"
                  style={{ width: `${completedPct}%` }}
                  title={`Completed: ${completedPct}%`}
                />
              )}
              {inProgressPct > 0 && (
                <div
                  className="bg-sky-500"
                  style={{ width: `${inProgressPct}%` }}
                  title={`In Progress: ${inProgressPct}%`}
                />
              )}
              {todoPct > 0 && (
                <div
                  className="bg-slate-400"
                  style={{ width: `${todoPct}%` }}
                  title={`To Do: ${todoPct}%`}
                />
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span>Completed ({stats?.completed_tasks ?? 0})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                <span>In Progress ({stats?.in_progress_tasks ?? 0})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                <span>To Do ({stats?.pending_tasks ?? 0})</span>
              </div>
            </div>
          </div>
        </div>

        {/* Priority Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">Tasks by Priority</h3>
          <p className="mt-0.5 text-xs text-slate-500">Distribution across all tasks</p>

          <div className="mt-5 space-y-4">
            {[
              {
                label: "High Priority",
                count: stats?.priority_breakdown.high ?? 0,
                barColor: "bg-rose-500",
              },
              {
                label: "Medium Priority",
                count: stats?.priority_breakdown.medium ?? 0,
                barColor: "bg-amber-500",
              },
              {
                label: "Low Priority",
                count: stats?.priority_breakdown.low ?? 0,
                barColor: "bg-slate-400",
              },
            ].map((item) => {
              const itemPct = total > 0 ? Math.round((item.count / total) * 100) : 0;
              return (
                <div key={item.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="text-slate-500">
                      {item.count} ({itemPct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${item.barColor}`}
                      style={{ width: `${itemPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Tasks & Upcoming Deadlines */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Tasks */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Recent Tasks</h3>
            <Link
              to="/tasks"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {stats && stats.recent_tasks.length > 0 ? (
              stats.recent_tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => setDetailTask(task)}
                  className="flex w-full items-center justify-between gap-3 px-6 py-3.5 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {task.due_date ? `Due ${formatDate(task.due_date)}` : "No due date"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </button>
              ))
            ) : (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">No tasks yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Create your first task to start tracking progress.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Deadlines */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Upcoming Deadlines</h3>
            <Link
              to="/tasks?sort_by=due_date&sort_order=asc"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>See schedule</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {stats && stats.upcoming_deadlines.length > 0 ? (
              stats.upcoming_deadlines.map((task) => {
                const overdue = isTaskOverdue(task);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setDetailTask(task)}
                    className="flex w-full items-center justify-between gap-3 px-6 py-3.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {task.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span className={overdue ? "font-medium text-rose-600" : "text-slate-500"}>
                          {formatDate(task.due_date)}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} />
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">No upcoming deadlines</p>
                <p className="mt-1 text-xs text-slate-500">
                  Tasks with future due dates will appear here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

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
