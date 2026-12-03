import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models  # noqa: F401  (importing registers the tables)
from .database import Base, engine
from .routers import auth_routes, bills, expenses

load_dotenv()

Base.metadata.create_all(bind=engine)

app = FastAPI(title="DailyLedger API")

# CORS: which websites (origins) are allowed to call this API from a browser.
# Comes from .env locally; in production we'll set it to the live frontend URL.
allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:5500").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(expenses.router)
app.include_router(bills.router)


@app.get("/")
def root():
    return {"message": "DailyLedger API is running"}


@app.get("/health")
def health():
    return {"status": "ok"}