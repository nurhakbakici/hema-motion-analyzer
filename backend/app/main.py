from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api import techniques, analysis

app = FastAPI(
    title=settings.app_title,
    version=settings.app_version,
    description="Track and score HEMA technique execution using pose estimation.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(techniques.router)
app.include_router(analysis.router)


@app.get("/health")
def health():
    return {"status": "ok", "version": settings.app_version}
