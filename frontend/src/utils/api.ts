const BASE = "";

export interface TechniqueInfo {
  id: string;
  name: string;
  description: string;
  expert_count: number;
  created_at: string;
}

export interface ScoreBreakdown {
  overall_percentile: number;
  timing_score: number;
  spatial_score: number;
  smoothness_score: number;
  best_matching_reference: string | null;
  feedback: string[];
}

export interface AnalysisResult {
  session_id: string;
  technique_id: string;
  technique_name: string;
  frame_count: number;
  duration_seconds: number;
  score: ScoreBreakdown;
  analyzed_at: string;
}

export interface PoseFrame {
  frame_index: number;
  timestamp_ms: number;
  landmarks: Array<{ x: number; y: number; z: number; visibility: number }>;
}

function formatApiError(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (typeof item === "object" && item && "msg" in item ? String(item.msg) : String(item)))
      .join("; ");
  }
  if (detail && typeof detail === "object" && "msg" in detail) {
    return String((detail as { msg: unknown }).msg);
  }
  return fallback;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, init);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(formatApiError(err.detail, res.statusText || "Request failed"));
  }
  return res.json() as Promise<T>;
}

export const api = {
  listTechniques: () => request<TechniqueInfo[]>("/techniques/"),

  createTechnique: (name: string, description = "") =>
    request<TechniqueInfo>("/techniques/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    }),

  uploadExpertVideo: (techniqueId: string, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<{ message: string; frame_count: number }>(`/techniques/${techniqueId}/upload`, {
      method: "POST",
      body: fd,
    });
  },

  analyzeVideo: (techniqueId: string, file: File) => {
    const fd = new FormData();
    fd.append("technique_id", techniqueId);
    fd.append("file", file);
    return request<AnalysisResult>("/analysis/video", { method: "POST", body: fd });
  },

  analyzeFrames: (techniqueId: string, frames: PoseFrame[]) =>
    request<AnalysisResult>("/analysis/frames", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ technique_id: techniqueId, frames }),
    }),
};
