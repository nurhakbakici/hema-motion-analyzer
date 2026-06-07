from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    app_title: str = "HEMA Motion Analyzer"
    app_version: str = "0.1.0"

    data_dir: Path = Path(__file__).parent.parent.parent / "data"
    experts_dir: Path = data_dir / "experts"
    sessions_dir: Path = data_dir / "sessions"

    # Pose landmark smoothing window (frames)
    smoothing_window: int = 5

    # Minimum pose detection confidence
    min_detection_confidence: float = 0.6
    min_tracking_confidence: float = 0.5

    # DTW comparison: window size as fraction of sequence length
    dtw_window_fraction: float = 0.15

    # Percentile scoring: how many expert reference sequences to compare against
    max_reference_sequences: int = 50

    model_config = {"env_file": ".env"}


settings = Settings()
