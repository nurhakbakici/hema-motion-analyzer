import { useRef, useState } from "react";
import { Video, StopCircle, Loader2, AlertCircle } from "lucide-react";
import { usePoseCapture } from "../hooks/usePoseCapture";
import type { PoseFrame } from "../utils/api";

interface Props {
  onFramesReady: (frames: PoseFrame[]) => void;
  disabled?: boolean;
}

export function CameraRecorder({ onFramesReady, disabled }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null!);
  const { status, error, frameCount, startRecording, stopRecording } = usePoseCapture(videoRef);

  const handleStop = () => {
    const frames = stopRecording();
    onFramesReady(frames);
  };

  return (
    <div className="card space-y-4">
      <h2 className="font-display text-xl text-accent-400">Live Camera Analysis</h2>

      <div className="relative aspect-video bg-brand-900 rounded-xl overflow-hidden border border-brand-700">
        <video
          ref={videoRef}
          muted
          playsInline
          className="w-full h-full object-cover"
          style={{ transform: "scaleX(-1)" }}
        />

        {status === "idle" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-brand-400 gap-3">
            <Video size={48} />
            <span className="text-sm">Camera preview will appear here</span>
          </div>
        )}

        {status === "loading" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-brand-900/80">
            <Loader2 size={36} className="animate-spin text-accent-400" />
            <span className="text-sm text-brand-300">Loading pose model…</span>
          </div>
        )}

        {status === "recording" && (
          <div className="absolute top-3 left-3 flex items-center gap-2 bg-red-600/80 rounded-full px-3 py-1 text-xs font-medium backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            REC &nbsp;·&nbsp; {frameCount} frames
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 text-red-400 text-sm bg-red-900/20 rounded-lg px-4 py-2.5 border border-red-800">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      <div className="flex gap-3">
        {status !== "recording" ? (
          <button
            className="btn-primary flex items-center gap-2"
            onClick={startRecording}
            disabled={disabled || status === "loading"}
          >
            {status === "loading" ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Video size={16} />
            )}
            Start Recording
          </button>
        ) : (
          <button
            className="btn-primary flex items-center gap-2 bg-red-600 hover:bg-red-500"
            onClick={handleStop}
          >
            <StopCircle size={16} />
            Stop &amp; Analyze ({frameCount} frames)
          </button>
        )}
      </div>
    </div>
  );
}
