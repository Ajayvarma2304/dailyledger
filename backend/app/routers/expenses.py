from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Expense, User
from ..schemas import CategoryTotal, ExpenseCreate, ExpenseOut, MonthlySummary

router = APIRouter(prefix="/expenses", tags=["Expenses"])

MONTH_PATTERN = r"^\d{4}-(0[1-9]|1[0-2])$"  # YYYY-MM, month 01–12


def month_range(month: str | None) -> tuple[str, date, date]:
    """'2026-12' -> ('2026-12', 2026-12-01, 2027-01-01). Defaults to the current month."""
    month = month or date.today().strftime("%Y-%m")
    year, mon = map(int, month.split("-"))
    start = date(year, mon, 1)
    end = date(year + 1, 1, 1) if mon == 12 else date(year, mon + 1, 1)
    return month, start, end


def get_owned_expense(db: Session, expense_id: int, user: User) -> Expense:
    """Returns the expense only if it belongs to this user, otherwise 404."""
    expense = db.get(Expense, expense_id)
    if expense is None or expense.user_id != user.id:
        raise HTTPException(status_code=404, detail="Expense not found")
    return expense


@router.get("/summary", response_model=MonthlySummary)
def monthly_summary(
    month: str | None = Query(None, pattern=MONTH_PATTERN, description="YYYY-MM (default: current month)"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    month, start, end = month_range(month)
    rows = db.execute(
        select(Expense.category, func.sum(Expense.amount))
        .where(Expense.user_id == user.id, Expense.spent_on >= start, Expense.spent_on < end)
        .group_by(Expense.category)
        .order_by(func.sum(Expense.amount).desc())
    ).all()

    by_category = [CategoryTotal(category=category, total=total) for category, total in rows]
    total = sum((c.total for c in by_category), Decimal("0"))
    return MonthlySummary(month=month, total=total, by_category=by_category)


@router.get("", response_model=list[ExpenseOut])
def list_expenses(
    month: str | None = Query(None, pattern=MONTH_PATTERN, description="YYYY-MM (default: current month)"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _, start, end = month_range(month)
    stmt = (
        select(Expense)
        .where(Expense.user_id == user.id, Expense.spent_on >= start, Expense.spent_on < end)
        .order_by(Expense.spent_on.desc(), Expense.id.desc())
    )
    return db.scalars(stmt).all()


@router.post("", response_model=ExpenseOut, status_code=status.HTTP_201_CREATED)
def create_expense(data: ExpenseCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    expense = Expense(**data.model_dump(), user_id=user.id)
    db.add(expense)
    db.commit()
    db.refresh(expense)
    return expense


@router.put("/{expense_id}", response_model=ExpenseOut)
def update_expense(
    expense_id: int, data: ExpenseCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    expense = get_owned_expense(db, expense_id, user)
    for key, value in data.model_dump().items():
        setattr(expense, key, value)
    db.commit()
    db.refresh(expense)
    return expense


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expense(expense_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    expense = get_owned_expense(db, expense_id, user)
    db.delete(expense)
    db.commit()