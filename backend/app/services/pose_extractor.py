"""
Extracts MediaPipe pose landmarks from video files or image frames.
Returns a normalized (N, 33, 4) numpy array — one row per frame,
33 landmarks each with (x, y, z, visibility).
"""
import subprocess
import tempfile
import cv2
import mediapipe as mp
import numpy as np
from pathlib import Path
from typing import Generator

from app.core.config import settings

mp_pose = mp.solutions.pose


# Indices of landmarks relevant for sword-fighting techniques
# (excludes face landmarks 0-10 which add noise without motion value)
RELEVANT_LANDMARKS = list(range(11, 33))


def _smooth_sequence(seq: np.ndarray, window: int) -> np.ndarray:
    """Apply a simple moving-average smoothing along the time axis."""
    if window <= 1 or len(seq) < window:
        return seq
    kernel = np.ones(window) / window
    smoothed = np.copy(seq)
    for joint in range(seq.shape[1]):
        for coord in range(seq.shape[2]):
            smoothed[:, joint, coord] = np.convolve(
                seq[:, joint, coord], kernel, mode="same"
            )
    return smoothed


def _open_video_capture(video_path: Path) -> cv2.VideoCapture:
    cap = cv2.VideoCapture(str(video_path), cv2.CAP_FFMPEG)
    if cap.isOpened():
        ret, _ = cap.read()
        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
        if ret:
            return cap
        cap.release()

    raise ValueError(
        "Video could not be read. Save/export as MP4 (H.264) and ensure the file is not corrupted."
    )


def _convert_video_with_ffmpeg(video_path: Path) -> Path:
    try:
        import imageio_ffmpeg
    except ImportError as exc:
        raise ValueError(
            "Video format is not supported. Convert the file to MP4 (H.264) and try again."
        ) from exc

    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    out_path = Path(tempfile.mktemp(suffix=".mp4"))
    cmd = [
        ffmpeg,
        "-y",
        "-i",
        str(video_path),
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-an",
        str(out_path),
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    try:
        valid = (
            result.returncode == 0
            and out_path.exists()
            and out_path.stat().st_size > 0
        )
    except OSError:
        valid = False

    if not valid:
        out_path.unlink(missing_ok=True)
        raise ValueError(
            "Video format is not supported. Convert the file to MP4 (H.264) and try again."
        )
    return out_path


def _prepare_video_path(video_path: Path) -> tuple[Path, bool]:
    try:
        cap = _open_video_capture(video_path)
        cap.release()
        return video_path, False
    except ValueError:
        converted = _convert_video_with_ffmpeg(video_path)
        return converted, True


def extract_from_video(video_path: Path) -> tuple[np.ndarray, float]:
    """
    Process a video file and return pose landmarks.

    Returns:
        landmarks: ndarray of shape (N, len(RELEVANT_LANDMARKS), 4)
        fps: frames per second of the source video
    """
    readable_path, cleanup = _prepare_video_path(video_path)
    cap = _open_video_capture(readable_path)

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    frames_data: list[np.ndarray] = []
    total_frames = 0

    try:
        with mp_pose.Pose(
            static_image_mode=False,
            model_complexity=1,
            smooth_landmarks=True,
            min_detection_confidence=settings.min_detection_confidence,
            min_tracking_confidence=settings.min_tracking_confidence,
        ) as pose:
            while True:
                ret, frame = cap.read()
                if not ret:
                    break
                total_frames += 1
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                result = pose.process(rgb)
                if result.pose_landmarks:
                    row = np.array(
                        [
                            [lm.x, lm.y, lm.z, lm.visibility]
                            for i, lm in enumerate(result.pose_landmarks.landmark)
                            if i in RELEVANT_LANDMARKS
                        ],
                        dtype=np.float32,
                    )
                    frames_data.append(row)
    finally:
        cap.release()
        if cleanup:
            readable_path.unlink(missing_ok=True)

    if total_frames == 0:
        raise ValueError(
            "Video could not be read. Save/export as MP4 (H.264) and ensure the file is not corrupted."
        )

    if not frames_data:
        raise ValueError(
            "No body pose detected. Film the full body from the side with good lighting and a clear background."
        )

    landmarks = np.stack(frames_data)  # (N, J, 4)
    landmarks = _smooth_sequence(landmarks, settings.smoothing_window)
    return landmarks, fps


def extract_from_frames(
    frames: Generator[np.ndarray, None, None],
) -> list[np.ndarray]:
    """
    Process a stream of BGR numpy frames (e.g. from a webcam).
    Returns a list of per-frame landmark arrays (J, 4).
    """
    results: list[np.ndarray] = []

    with mp_pose.Pose(
        static_image_mode=False,
        model_complexity=1,
        smooth_landmarks=True,
        min_detection_confidence=settings.min_detection_confidence,
        min_tracking_confidence=settings.min_tracking_confidence,
    ) as pose:
        for frame in frames:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            result = pose.process(rgb)
            if result.pose_landmarks:
                row = np.array(
                    [
                        [lm.x, lm.y, lm.z, lm.visibility]
                        for i, lm in enumerate(result.pose_landmarks.landmark)
                        if i in RELEVANT_LANDMARKS
                    ],
                    dtype=np.float32,
                )
                results.append(row)

    return results