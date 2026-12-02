from fastapi import FastAPI

from . import models  # noqa: F401  (importing registers the tables)
from .database import Base, engine

Base.metadata.create_all(bind=engine)

app = FastAPI(title="DailyLedger API")


@app.get("/")
def root():
    return {"message": "DailyLedger API is running"}


@app.get("/health")
def health():
    return {"status": "ok"}