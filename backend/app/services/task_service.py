from datetime import datetime, timezone
from typing import List, Optional
from fastapi import status
from sqlalchemy import asc, desc, nulls_last
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.models.task import Task
from app.schemas.task import TaskCreate, TaskPriority, TaskStatus, TaskUpdate


def create_task(db: Session, user_id: int, data: TaskCreate) -> Task:
    task = Task(
        title=data.title,
        description=data.description,
        status=data.status,
        priority=data.priority,
        due_date=data.due_date,
        user_id=user_id,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def get_tasks(
    db: Session,
    user_id: int,
    search: Optional[str] = None,
    task_status: Optional[TaskStatus] = None,
    priority: Optional[TaskPriority] = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
    overdue_only: bool = False,
) -> List[Task]:
    query = db.query(Task).filter(Task.user_id == user_id)

    if search and search.strip():
        query = query.filter(Task.title.ilike(f"%{search.strip()}%"))

    if task_status:
        query = query.filter(Task.status == task_status)

    if priority:
        query = query.filter(Task.priority == priority)

    if overdue_only:
        now = datetime.now(timezone.utc)
        query = query.filter(
            Task.due_date.is_not(None),
            Task.due_date < now,
            Task.status != "Completed",
        )

    order_fn = asc if sort_order == "asc" else desc
    if sort_by == "due_date":
        query = query.order_by(nulls_last(order_fn(Task.due_date)), desc(Task.created_at))
    else:
        query = query.order_by(order_fn(Task.created_at))

    return query.all()


def get_task_by_id(db: Session, task_id: int, user_id: int) -> Task:
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found.",
        )
    if task.user_id != user_id:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this task.",
        )
    return task


def update_task(db: Session, task_id: int, user_id: int, data: TaskUpdate) -> Task:
    task = get_task_by_id(db, task_id, user_id)
    updates = data.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(task, field, value)
    db.commit()
    db.refresh(task)
    return task


def update_task_status(
    db: Session, task_id: int, user_id: int, new_status: TaskStatus
) -> Task:
    task = get_task_by_id(db, task_id, user_id)
    task.status = new_status
    db.commit()
    db.refresh(task)
    return task


def delete_task(db: Session, task_id: int, user_id: int) -> None:
    task = get_task_by_id(db, task_id, user_id)
    db.delete(task)
    db.commit()
