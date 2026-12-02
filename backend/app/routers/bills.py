from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Bill, User
from ..schemas import BillCreate, BillOut

router = APIRouter(prefix="/bills", tags=["Bills"])


def get_owned_bill(db: Session, bill_id: int, user: User) -> Bill:
    bill = db.get(Bill, bill_id)
    if bill is None or bill.user_id != user.id:
        raise HTTPException(status_code=404, detail="Bill not found")
    return bill


@router.get("", response_model=list[BillOut])
def list_bills(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    stmt = select(Bill).where(Bill.user_id == user.id).order_by(Bill.due_day, Bill.name)
    return db.scalars(stmt).all()


@router.post("", response_model=BillOut, status_code=status.HTTP_201_CREATED)
def create_bill(data: BillCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    bill = Bill(**data.model_dump(), user_id=user.id)
    db.add(bill)
    db.commit()
    db.refresh(bill)
    return bill


@router.put("/{bill_id}", response_model=BillOut)
def update_bill(bill_id: int, data: BillCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    bill = get_owned_bill(db, bill_id, user)
    for key, value in data.model_dump().items():
        setattr(bill, key, value)
    db.commit()
    db.refresh(bill)
    return bill


@router.delete("/{bill_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bill(bill_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    bill = get_owned_bill(db, bill_id, user)
    db.delete(bill)
    db.commit()