"""
Extracts MediaPipe pose landmarks from video files or image frames.
Returns a normalized (N, 33, 4) numpy array — one row per frame,
33 landmarks each with (x, y, z, visibility).
"""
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


def extract_from_video(video_path: Path) -> tuple[np.ndarray, float]:
    """
    Process a video file and return pose landmarks.

    Returns:
        landmarks: ndarray of shape (N, len(RELEVANT_LANDMARKS), 4)
        fps: frames per second of the source video
    """
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError(f"Cannot open video: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    frames_data: list[np.ndarray] = []

    with mp_pose.Pose(
        static_image_mode=False,
        model_complexity=2,
        smooth_landmarks=True,
        min_detection_confidence=settings.min_detection_confidence,
        min_tracking_confidence=settings.min_tracking_confidence,
    ) as pose:
        while True:
            ret, frame = cap.read()
            if not ret:
                break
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

    cap.release()

    if not frames_data:
        raise ValueError("No pose landmarks detected in video.")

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
