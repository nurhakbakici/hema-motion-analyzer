import shutil
import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from fastapi.responses import JSONResponse

from app.models.schemas import TechniqueInfo, TechniqueCreate, ExpertUploadResponse
from app.services import technique_store, pose_extractor

router = APIRouter(prefix="/techniques", tags=["techniques"])


@router.get("/", response_model=list[TechniqueInfo])
def list_techniques():
    return technique_store.list_techniques()


@router.get("/{technique_id}", response_model=TechniqueInfo)
def get_technique(technique_id: str):
    t = technique_store.get_technique(technique_id)
    if not t:
        raise HTTPException(status_code=404, detail="Technique not found")
    return t


@router.post("/", response_model=TechniqueInfo, status_code=201)
def create_technique(body: TechniqueCreate):
    return technique_store.create_technique(name=body.name, description=body.description)


@router.post("/{technique_id}/upload", response_model=ExpertUploadResponse)
async def upload_expert_video(
    technique_id: str,
    file: UploadFile = File(...),
):
    t = technique_store.get_technique(technique_id)
    if not t:
        raise HTTPException(status_code=404, detail="Technique not found")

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

    video_id = technique_store.add_expert_sequence(
        technique_id=technique_id,
        landmarks=landmarks,
        fps=fps,
        source_filename=file.filename or "unknown",
    )

    return ExpertUploadResponse(
        technique_id=technique_id,
        technique_name=t.name,
        video_id=video_id,
        frame_count=len(landmarks),
        duration_seconds=round(len(landmarks) / fps, 2),
        landmarks_extracted=len(landmarks),
        message="Expert video processed and stored successfully.",
    )
