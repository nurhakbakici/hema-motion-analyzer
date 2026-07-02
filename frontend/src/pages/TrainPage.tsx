import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { Upload, CheckCircle, AlertCircle, Loader2, BookOpen } from "lucide-react";
import { api, type TechniqueInfo } from "../utils/api";

export function TrainPage() {
  const [params] = useSearchParams();
  const [techniques, setTechniques] = useState<TechniqueInfo[]>([]);
  const [selectedId, setSelectedId] = useState(params.get("technique") ?? "");
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string; frames?: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.listTechniques().then(setTechniques);
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) {
      setResult({ ok: false, message: "Please select a technique first." });
      return;
    }
    if (!selectedFile) {
      setResult({ ok: false, message: "Please choose a video file first." });
      return;
    }

    setUploading(true);
    setResult(null);
    try {
      const res = await api.uploadExpertVideo(selectedId, selectedFile);
      setResult({ ok: true, message: res.message, frames: res.frame_count });
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = "";
      api.listTechniques().then(setTechniques);
    } catch (e: any) {
      setResult({ ok: false, message: e.message });
    } finally {
      setUploading(false);
    }
  };

  const selected = techniques.find(t => t.id === selectedId);

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-semibold">Train — Upload Expert Videos</h1>
        <p className="text-brand-400 text-sm mt-1">
          Upload expert practitioner recordings to build the reference library for each technique.
        </p>
      </div>

      <form onSubmit={handleUpload} className="card space-y-5">
        <div className="space-y-2">
          <label className="text-sm font-medium text-brand-300">Technique *</label>
          <select
            className="w-full bg-brand-700 border border-brand-600 rounded-lg px-3 py-2 text-sm outline-none focus:border-accent-500"
            value={selectedId}
            onChange={e => setSelectedId(e.target.value)}
          >
            <option value="">— Select a technique —</option>
            {techniques.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        {selected && (
          <div className="flex items-center gap-2 text-xs text-brand-400 bg-brand-700 rounded-lg px-3 py-2">
            <BookOpen size={14} />
            {selected.expert_count} expert reference{selected.expert_count !== 1 ? "s" : ""} already stored
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium text-brand-300">Expert video file *</label>
          <label className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-brand-600 hover:border-accent-500 rounded-xl p-8 cursor-pointer transition-colors">
            <Upload size={28} className="text-brand-400" />
            <div className="text-center">
              <div className="text-sm font-medium">Click to select video</div>
              <div className="text-xs text-brand-400 mt-1">MP4, MOV, AVI — clear view of the full body</div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="video/*,.mp4,.mov,.avi,.mkv,.webm"
              className="hidden"
              onChange={(e) => {
                setResult(null);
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
        </div>

        <button
          type="submit"
          className="btn-primary w-full flex items-center justify-center gap-2"
          disabled={uploading || !selectedId || !selectedFile}
        >
          {uploading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Processing video (may take a while)…
            </>
          ) : (
            <>
              <Upload size={16} />
              Upload &amp; Extract Poses
            </>
          )}
        </button>

        {result && (
          <div
            className={`flex items-start gap-3 rounded-lg px-4 py-3 text-sm border ${
              result.ok
                ? "bg-green-900/20 border-green-800 text-green-300"
                : "bg-red-900/20 border-red-800 text-red-300"
            }`}
          >
            {result.ok ? <CheckCircle size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />}
            <div>
              {result.message}
              {result.frames && (
                <div className="text-xs opacity-70 mt-0.5">{result.frames} pose frames extracted.</div>
              )}
            </div>
          </div>
        )}
      </form>

      <div className="card space-y-3 text-sm text-brand-400">
        <h3 className="font-semibold text-brand-300">Tips for best results</h3>
        <ul className="space-y-1.5 list-disc list-inside">
          <li>Film the full body from a side or 45° angle</li>
          <li>Good lighting with a plain background improves landmark accuracy</li>
          <li>Each video should show one clean repetition of the technique</li>
          <li>Upload at least 3–5 expert videos per technique for reliable scoring</li>
        </ul>
      </div>
    </div>
  );
}
