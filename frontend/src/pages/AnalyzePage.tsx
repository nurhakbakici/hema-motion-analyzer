import { useState, useEffect, useRef } from "react";
import { Upload, Loader2, AlertCircle } from "lucide-react";
import { api, type TechniqueInfo, type AnalysisResult, type PoseFrame } from "../utils/api";
import { ScoreGauge } from "../components/ScoreGauge";
import { CameraRecorder } from "../components/CameraRecorder";

type Mode = "camera" | "file";

export function AnalyzePage() {
  const [techniques, setTechniques] = useState<TechniqueInfo[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [mode, setMode] = useState<Mode>("camera");
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.listTechniques().then(setTechniques);
  }, []);

  const handleFileAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) {
      setError("Please select a technique first.");
      return;
    }
    if (!selectedFile) {
      setError("Please choose a video file first.");
      return;
    }

    setAnalyzing(true);
    setError(null);
    setResult(null);
    try {
      setResult(await api.analyzeVideo(selectedId, selectedFile));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFramesReady = async (frames: PoseFrame[]) => {
    if (!selectedId) { setError("Select a technique first."); return; }
    setAnalyzing(true);
    setError(null);
    setResult(null);
    try {
      setResult(await api.analyzeFrames(selectedId, frames));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Analyze Technique</h1>
        <p className="text-brand-400 text-sm mt-1">
          Record with your camera or upload a video and get an instant percentile score.
        </p>
      </div>

      {/* Technique selector */}
      <div className="card space-y-3">
        <label className="text-sm font-medium text-brand-300">Select Technique</label>
        <select
          className="w-full bg-brand-700 border border-brand-600 rounded-lg px-3 py-2 text-sm outline-none focus:border-accent-500"
          value={selectedId}
          onChange={e => { setSelectedId(e.target.value); setResult(null); setError(null); }}
        >
          <option value="">— Choose technique to analyze —</option>
          {techniques.map(t => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.expert_count} refs)
            </option>
          ))}
        </select>
      </div>

      {/* Mode toggle */}
      <div className="flex gap-2">
        {(["camera", "file"] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => { setMode(m); setResult(null); setError(null); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              mode === m
                ? "bg-brand-700 text-white"
                : "text-brand-400 hover:text-white"
            }`}
          >
            {m === "camera" ? "Live Camera" : "Upload Video"}
          </button>
        ))}
      </div>

      {/* Camera mode */}
      {mode === "camera" && (
        <CameraRecorder
          onFramesReady={handleFramesReady}
          disabled={!selectedId || analyzing}
        />
      )}

      {/* File upload mode */}
      {mode === "file" && (
        <form onSubmit={handleFileAnalyze} className="card space-y-5">
          <label className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-brand-600 hover:border-accent-500 rounded-xl p-8 cursor-pointer transition-colors">
            <Upload size={28} className="text-brand-400" />
            <div className="text-center">
              <div className="text-sm font-medium">Click to select your practice video</div>
              <div className="text-xs text-brand-400 mt-1">MP4, MOV, AVI</div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="video/*,.mp4,.mov,.avi,.mkv,.webm"
              className="hidden"
              onChange={(e) => {
                setError(null);
                setSelectedFile(e.target.files?.[0] ?? null);
              }}
            />
          </label>
          {selectedFile && (
            <div className="text-xs text-brand-300 px-1">
              Selected: <span className="text-accent-400">{selectedFile.name}</span>
              {" "}({(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)
            </div>
          )}
          {selectedId && techniques.find((t) => t.id === selectedId)?.expert_count === 0 && (
            <div className="text-sm text-amber-300 bg-amber-900/20 border border-amber-800 rounded-lg px-4 py-3">
              This technique has no expert videos yet. Upload reference videos on the Train page first.
            </div>
          )}
          <button
            type="submit"
            className="btn-primary w-full flex items-center justify-center gap-2"
            disabled={analyzing || !selectedId || !selectedFile}
          >
            {analyzing ? <><Loader2 size={16} className="animate-spin" /> Analyzing…</> : "Analyze Video"}
          </button>
        </form>
      )}

      {analyzing && (
        <div className="card flex items-center gap-3 text-brand-300">
          <Loader2 size={20} className="animate-spin text-accent-400 shrink-0" />
          <div>
            <div className="font-medium">Analyzing your technique…</div>
            <div className="text-xs text-brand-400 mt-0.5">Comparing against expert references using DTW</div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-lg px-4 py-3 text-sm border bg-red-900/20 border-red-800 text-red-300">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm text-brand-400">
            <span>Session <code className="text-brand-300">{result.session_id}</code></span>
            <span>{result.duration_seconds.toFixed(1)}s · {result.frame_count} frames</span>
          </div>
          <ScoreGauge score={result.score} />
        </div>
      )}
    </div>
  );
}
