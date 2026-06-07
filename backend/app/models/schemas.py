from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class TechniqueInfo(BaseModel):
    id: str
    name: str
    description: str
    expert_count: int
    created_at: datetime


class TechniqueCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str = Field(default="", max_length=500)


class ExpertUploadResponse(BaseModel):
    technique_id: str
    technique_name: str
    video_id: str
    frame_count: int
    duration_seconds: float
    landmarks_extracted: int
    message: str


class AnalysisRequest(BaseModel):
    technique_id: str


class LandmarkPoint(BaseModel):
    x: float
    y: float
    z: float
    visibility: float


class PoseFrame(BaseModel):
    frame_index: int
    timestamp_ms: float
    landmarks: list[LandmarkPoint]


class ScoreBreakdown(BaseModel):
    overall_percentile: float = Field(..., ge=0, le=100)
    timing_score: float = Field(..., ge=0, le=100)
    spatial_score: float = Field(..., ge=0, le=100)
    smoothness_score: float = Field(..., ge=0, le=100)
    best_matching_reference: Optional[str] = None
    feedback: list[str]


class AnalysisResult(BaseModel):
    session_id: str
    technique_id: str
    technique_name: str
    frame_count: int
    duration_seconds: float
    score: ScoreBreakdown
    analyzed_at: datetime
