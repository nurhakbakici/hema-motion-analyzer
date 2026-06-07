"""
Analysis endpoints:
  POST /analysis/video  — upload a practitioner video, get a score
  POST /analysis/frames — upload a JSON payload of raw frames (from webcam JS client)
"""
import shutil
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from pydantic import BaseModel

from app.models.schemas import AnalysisResult, PoseFrame, ScoreBreakdown
from app.services import pose_extractor, technique_store, scorer

router = APIRouter(prefix="/analysis", tags=["analysis"])


@router.post("/video", response_model=AnalysisResult)
async def analyze_video(
    technique_id: str = Form(...),
    file: UploadFile = File(...),
):
    t = technique_store.get_technique(technique_id)
    if not t:
        raise HTTPException(status_code=404, detail="Technique not found")

    expert_seqs = technique_store.load_expert_sequences(technique_id)
    if not expert_seqs:
        raise HTTPException(
            status_code=422,
            detail="No expert reference videos for this technique. Upload at least one first.",
        )

    suffix = Path(file.filename or "video.mp4").suffix or ".mp4"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = Path(tmp.name)

    try:
        landmarks, fps = pose_extractor.extract_from_video(tmp_path)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    finally:
        tmp_path.unlink(missing_ok=True)

    score = scorer.score_sequence(landmarks, expert_seqs)
    session_id = str(uuid.uuid4())[:8]

    return AnalysisResult(
        session_id=session_id,
        technique_id=technique_id,
        technique_name=t.name,
        frame_count=len(landmarks),
        duration_seconds=round(len(landmarks) / fps, 2),
        score=score,
        analyzed_at=datetime.now(timezone.utc),
    )


class FramesPayload(BaseModel):
    technique_id: str
    frames: list[PoseFrame]


@router.post("/frames", response_model=AnalysisResult)
async def analyze_frames(payload: FramesPayload):
    """
    Accept pre-extracted pose frames from the browser (MediaPipe WASM).
    Each frame contains 22 landmark points (indices 11-32).
    """
    import numpy as np

    t = technique_store.get_technique(payload.technique_id)
    if not t:
        raise HTTPException(status_code=404, detail="Technique not found")

    expert_seqs = technique_store.load_expert_sequences(payload.technique_id)
    if not expert_seqs:
        raise HTTPException(
            status_code=422,
            detail="No expert reference videos for this technique.",
        )

    if len(payload.frames) < 10:
        raise HTTPException(status_code=422, detail="Too few frames — record at least 1 second of movement.")

    landmarks = np.array(
        [
            [[lm.x, lm.y, lm.z, lm.visibility] for lm in frame.landmarks]
            for frame in payload.frames
        ],
        dtype=np.float32,
    )

    fps = 30.0
    if len(payload.frames) > 1:
        total_ms = payload.frames[-1].timestamp_ms - payload.frames[0].timestamp_ms
        if total_ms > 0:
            fps = (len(payload.frames) - 1) / (total_ms / 1000)

    score = scorer.score_sequence(landmarks, expert_seqs)
    session_id = str(uuid.uuid4())[:8]

    return AnalysisResult(
        session_id=session_id,
        technique_id=payload.technique_id,
        technique_name=t.name,
        frame_count=len(landmarks),
        duration_seconds=round(len(landmarks) / fps, 2),
        score=score,
        analyzed_at=datetime.now(timezone.utc),
    )
