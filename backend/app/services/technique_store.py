"""
Manages persistence of technique definitions and their expert reference sequences.
Each technique lives in data/experts/<technique_id>/
  - meta.json  — TechniqueInfo
  - <video_id>.npy — landmark array (N, J, 4)
  - <video_id>.meta.json — per-video metadata
"""
import json
import uuid
import numpy as np
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from app.core.config import settings
from app.models.schemas import TechniqueInfo


def _technique_dir(technique_id: str) -> Path:
    return settings.experts_dir / technique_id


def list_techniques() -> list[TechniqueInfo]:
    techniques = []
    for d in sorted(settings.experts_dir.iterdir()):
        meta_file = d / "meta.json"
        if d.is_dir() and meta_file.exists():
            data = json.loads(meta_file.read_text())
            techniques.append(TechniqueInfo(**data))
    return techniques


def get_technique(technique_id: str) -> Optional[TechniqueInfo]:
    meta_file = _technique_dir(technique_id) / "meta.json"
    if not meta_file.exists():
        return None
    return TechniqueInfo(**json.loads(meta_file.read_text()))


def create_technique(name: str, description: str = "") -> TechniqueInfo:
    technique_id = str(uuid.uuid4())[:8]
    d = _technique_dir(technique_id)
    d.mkdir(parents=True, exist_ok=True)

    info = TechniqueInfo(
        id=technique_id,
        name=name,
        description=description,
        expert_count=0,
        created_at=datetime.now(timezone.utc),
    )
    (d / "meta.json").write_text(info.model_dump_json(indent=2))
    return info


def add_expert_sequence(
    technique_id: str,
    landmarks: np.ndarray,
    fps: float,
    source_filename: str,
) -> str:
    d = _technique_dir(technique_id)
    if not d.exists():
        raise ValueError(f"Technique {technique_id} not found")

    video_id = str(uuid.uuid4())[:8]
    np.save(str(d / f"{video_id}.npy"), landmarks)

    video_meta = {
        "video_id": video_id,
        "source_filename": source_filename,
        "frame_count": len(landmarks),
        "fps": fps,
        "duration_seconds": len(landmarks) / fps,
        "added_at": datetime.now(timezone.utc).isoformat(),
    }
    (d / f"{video_id}.meta.json").write_text(json.dumps(video_meta, indent=2))

    # Update expert count
    meta_file = d / "meta.json"
    info = TechniqueInfo(**json.loads(meta_file.read_text()))
    updated = info.model_copy(update={"expert_count": info.expert_count + 1})
    meta_file.write_text(updated.model_dump_json(indent=2))

    return video_id


def load_expert_sequences(technique_id: str) -> list[np.ndarray]:
    d = _technique_dir(technique_id)
    sequences = []
    for npy_file in sorted(d.glob("*.npy")):
        sequences.append(np.load(str(npy_file)))
    return sequences
