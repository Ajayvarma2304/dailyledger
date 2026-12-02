from fastapi import FastAPI

app = FastAPI(title="DailyLedger API")


@app.get("/")
def root():
    return {"message": "DailyLedger API is running"}


@app.get("/health")
def health():
    return {"status": "ok"}