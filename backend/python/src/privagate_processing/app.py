from fastapi import FastAPI
from pydantic import BaseModel


app = FastAPI(
    title="PRIVAGATE Processing Service",
    version="0.1.0",
    docs_url="/docs",
)


class HealthResponse(BaseModel):
    status: str = "ok"
    service: str = "python-processing"


@app.get("/healthz", response_model=HealthResponse)
async def healthz() -> HealthResponse:
    return HealthResponse()
