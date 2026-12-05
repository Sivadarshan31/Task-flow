from typing import List
from pydantic import BaseModel

from app.schemas.task import TaskResponse


class PriorityBreakdown(BaseModel):
    low: int
    medium: int
    high: int


class DashboardStats(BaseModel):
    total_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    completed_tasks: int
    overdue_tasks: int
    completion_percentage: float
    priority_breakdown: PriorityBreakdown
    recent_tasks: List[TaskResponse]
    upcoming_deadlines: List[TaskResponse]
