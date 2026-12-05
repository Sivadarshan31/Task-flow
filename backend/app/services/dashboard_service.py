from datetime import datetime, timezone
from sqlalchemy import asc, case, desc, func
from sqlalchemy.orm import Session

from app.models.task import Task
from app.schemas.dashboard import DashboardStats, PriorityBreakdown
from app.schemas.task import TaskResponse


def get_dashboard_stats(db: Session, user_id: int) -> DashboardStats:
    now = datetime.now(timezone.utc)

    agg = (
        db.query(
            func.count(Task.id).label("total"),
            func.coalesce(
                func.sum(case((Task.status == "To Do", 1), else_=0)), 0
            ).label("pending"),
            func.coalesce(
                func.sum(case((Task.status == "In Progress", 1), else_=0)), 0
            ).label("in_progress"),
            func.coalesce(
                func.sum(case((Task.status == "Completed", 1), else_=0)), 0
            ).label("completed"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (Task.due_date.is_not(None))
                            & (Task.due_date < now)
                            & (Task.status != "Completed"),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("overdue"),
            func.coalesce(
                func.sum(case((Task.priority == "Low", 1), else_=0)), 0
            ).label("low"),
            func.coalesce(
                func.sum(case((Task.priority == "Medium", 1), else_=0)), 0
            ).label("medium"),
            func.coalesce(
                func.sum(case((Task.priority == "High", 1), else_=0)), 0
            ).label("high"),
        )
        .filter(Task.user_id == user_id)
        .one()
    )

    total = int(agg.total or 0)
    pending = int(agg.pending or 0)
    in_progress = int(agg.in_progress or 0)
    completed = int(agg.completed or 0)
    overdue = int(agg.overdue or 0)

    completion_percentage = round((completed / total) * 100, 1) if total > 0 else 0.0

    recent_tasks = (
        db.query(Task)
        .filter(Task.user_id == user_id)
        .order_by(desc(Task.created_at))
        .limit(5)
        .all()
    )

    upcoming_deadlines = (
        db.query(Task)
        .filter(
            Task.user_id == user_id,
            Task.status != "Completed",
            Task.due_date.is_not(None),
            Task.due_date >= now,
        )
        .order_by(asc(Task.due_date))
        .limit(5)
        .all()
    )

    return DashboardStats(
        total_tasks=total,
        pending_tasks=pending,
        in_progress_tasks=in_progress,
        completed_tasks=completed,
        overdue_tasks=overdue,
        completion_percentage=completion_percentage,
        priority_breakdown=PriorityBreakdown(
            low=int(agg.low or 0),
            medium=int(agg.medium or 0),
            high=int(agg.high or 0),
        ),
        recent_tasks=[TaskResponse.model_validate(t) for t in recent_tasks],
        upcoming_deadlines=[TaskResponse.model_validate(t) for t in upcoming_deadlines],
    )
