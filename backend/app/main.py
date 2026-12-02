from fastapi import FastAPI

from . import models  # noqa: F401  (importing registers the tables)
from .database import Base, engine
from .routers import auth_routes, bills, expenses

Base.metadata.create_all(bind=engine)

app = FastAPI(title="DailyLedger API")
app.include_router(auth_routes.router)
app.include_router(expenses.router)
app.include_router(bills.router)


@app.get("/")
def root():
    return {"message": "DailyLedger API is running"}


@app.get("/health")
def health():
    return {"status": "ok"}