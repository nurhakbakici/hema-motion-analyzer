"""
Scores a practitioner's pose sequence against expert reference sequences.

Pipeline:
1. Normalize each sequence (hip-centered, scale-invariant).
2. Compute DTW distance between candidate and each reference.
3. Convert distances to a percentile rank (0 = worst, 100 = best).
4. Break down scores into timing, spatial, and smoothness sub-scores.
5. Generate natural-language feedback hints.
"""
import numpy as np
from scipy.spatial.distance import cdist
from scipy.signal import savgol_filter

from app.core.config import settings
from app.models.schemas import ScoreBreakdown


# Joint indices within RELEVANT_LANDMARKS (offset 11 in MediaPipe)
_LEFT_HIP = 23 - 11   # 12
_RIGHT_HIP = 24 - 11  # 13
_LEFT_SHOULDER = 11 - 11  # 0
_RIGHT_SHOULDER = 12 - 11  # 1


def _normalize(seq: np.ndarray) -> np.ndarray:
    """
    Center on mid-hip and scale so that shoulder width == 1.
    seq: (N, J, 4)  — last dim is (x, y, z, visibility)
    """
    positions = seq[:, :, :3].copy()  # (N, J, 3)

    mid_hip = (positions[:, _LEFT_HIP, :] + positions[:, _RIGHT_HIP, :]) / 2
    positions -= mid_hip[:, np.newaxis, :]  # center

    shoulder_width = np.linalg.norm(
        positions[:, _LEFT_SHOULDER, :] - positions[:, _RIGHT_SHOULDER, :],
        axis=-1,
    ).mean()
    if shoulder_width > 1e-6:
        positions /= shoulder_width

    normalized = seq.copy()
    normalized[:, :, :3] = positions
    return normalized


def _flatten(seq: np.ndarray) -> np.ndarray:
    """(N, J, 3) → (N, J*3) — use only xyz."""
    return seq[:, :, :3].reshape(len(seq), -1)


def _dtw_distance(a: np.ndarray, b: np.ndarray, window: int) -> float:
    """
    Sakoe-Chiba banded DTW.
    a, b: (N, D) and (M, D) flattened feature matrices.
    """
    n, m = len(a), len(b)
    w = max(window, abs(n - m))
    cost = np.full((n, m), np.inf)
    cost[0, 0] = np.linalg.norm(a[0] - b[0])

    for i in range(n):
        j_start = max(0, i - w)
        j_end = min(m, i + w + 1)
        for j in range(j_start, j_end):
            dist = np.linalg.norm(a[i] - b[j])
            prev = min(
                cost[i - 1, j] if i > 0 else np.inf,
                cost[i, j - 1] if j > 0 else np.inf,
                cost[i - 1, j - 1] if i > 0 and j > 0 else np.inf,
            )
            cost[i, j] = dist + (prev if prev != np.inf else 0)

    return float(cost[n - 1, m - 1])


def _smoothness_score(seq: np.ndarray) -> float:
    """
    Jerk-based smoothness metric.  Lower jerk → higher score.
    """
    positions = seq[:, :, :3].reshape(len(seq), -1)
    if len(positions) < 4:
        return 50.0
    try:
        smooth = savgol_filter(positions, window_length=min(7, len(positions) | 1), polyorder=3, axis=0)
    except Exception:
        smooth = positions
    jerk = np.diff(smooth, n=3, axis=0)
    rms_jerk = float(np.sqrt(np.mean(jerk ** 2)))
    # Map to 0-100: empirically calibrated against typical motion data
    score = max(0.0, min(100.0, 100.0 * np.exp(-rms_jerk * 2)))
    return score


def _timing_similarity(candidate: np.ndarray, reference: np.ndarray) -> float:
    """
    Compares speed profiles: ratio of movement velocities over time.
    Returns 0-100 where 100 = perfect timing match.
    """
    def velocity_profile(s: np.ndarray) -> np.ndarray:
        flat = _flatten(s)
        vel = np.linalg.norm(np.diff(flat, axis=0), axis=1)
        # Resample to fixed length 50
        idx = np.linspace(0, len(vel) - 1, 50)
        return np.interp(idx, np.arange(len(vel)), vel)

    vp_c = velocity_profile(candidate)
    vp_r = velocity_profile(reference)
    corr = float(np.corrcoef(vp_c, vp_r)[0, 1])
    corr = max(-1.0, min(1.0, corr))
    return (corr + 1) / 2 * 100  # map [-1,1] → [0,100]


def score_sequence(
    candidate_raw: np.ndarray,
    expert_sequences: list[np.ndarray],
) -> ScoreBreakdown:
    """
    Compare a candidate sequence against all expert references
    and return a percentile ScoreBreakdown.
    """
    if not expert_sequences:
        return ScoreBreakdown(
            overall_percentile=0.0,
            timing_score=0.0,
            spatial_score=0.0,
            smoothness_score=0.0,
            feedback=["No expert reference sequences available for this technique."],
        )

    candidate = _normalize(candidate_raw)
    candidate_flat = _flatten(candidate)

    experts = [_normalize(e) for e in expert_sequences[: settings.max_reference_sequences]]

    dtw_distances: list[float] = []
    timing_scores: list[float] = []

    for expert in experts:
        window = max(1, int(len(candidate_flat) * settings.dtw_window_fraction))
        expert_flat = _flatten(expert)
        dist = _dtw_distance(candidate_flat, expert_flat, window)
        dtw_distances.append(dist / max(len(candidate_flat), 1))  # normalize by length
        timing_scores.append(_timing_similarity(candidate, expert))

    # Spatial score: percentile of DTW (lower distance → better rank)
    best_idx = int(np.argmin(dtw_distances))
    best_dist = dtw_distances[best_idx]

    # Simulate a reference distribution for percentile calculation
    # We treat worst as 2× the median distance among experts
    all_dists = np.array(dtw_distances)
    median_dist = float(np.median(all_dists))
    worst_dist = median_dist * 2 if median_dist > 0 else 1.0
    spatial_percentile = max(0.0, min(100.0, (1 - best_dist / worst_dist) * 100))

    timing_percentile = float(np.mean(timing_scores))
    smoothness = _smoothness_score(candidate)

    overall = (spatial_percentile * 0.5 + timing_percentile * 0.3 + smoothness * 0.2)
    overall = max(0.0, min(100.0, overall))

    feedback = _generate_feedback(spatial_percentile, timing_percentile, smoothness)

    return ScoreBreakdown(
        overall_percentile=round(overall, 1),
        timing_score=round(timing_percentile, 1),
        spatial_score=round(spatial_percentile, 1),
        smoothness_score=round(smoothness, 1),
        best_matching_reference=str(best_idx),
        feedback=feedback,
    )


def _generate_feedback(spatial: float, timing: float, smoothness: float) -> list[str]:
    hints: list[str] = []

    if spatial < 40:
        hints.append("Body positioning deviates significantly from the reference. Focus on guard stance and blade angle.")
    elif spatial < 70:
        hints.append("Spatial alignment is reasonable but there is room to improve joint positioning.")
    else:
        hints.append("Excellent body positioning relative to the expert reference.")

    if timing < 40:
        hints.append("The timing and rhythm of the technique needs work — pay attention to the speed of transitions.")
    elif timing < 70:
        hints.append("Timing is decent but some phases of the technique are slower or faster than ideal.")
    else:
        hints.append("Timing closely matches the expert — good rhythm and flow.")

    if smoothness < 40:
        hints.append("Movement quality shows jerky transitions. Practice the sequence slowly before increasing speed.")
    elif smoothness < 70:
        hints.append("Movement is mostly smooth with a few abrupt transitions.")
    else:
        hints.append("Very smooth movement quality — excellent control.")

    return hints
