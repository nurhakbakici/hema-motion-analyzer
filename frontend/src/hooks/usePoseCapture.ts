/**
 * Captures webcam frames and runs MediaPipe Pose in the browser.
 * Returns collected PoseFrame[] when recording stops.
 */
import { useRef, useState, useCallback } from "react";
import type { PoseFrame } from "../utils/api";

type Status = "idle" | "loading" | "recording" | "done" | "error";

export function usePoseCapture(videoRef: React.RefObject<HTMLVideoElement>) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [frameCount, setFrameCount] = useState(0);

  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const framesRef = useRef<PoseFrame[]>([]);
  const startTimeRef = useRef<number>(0);
  const poseRef = useRef<any>(null);
  const frameIndexRef = useRef(0);

  const startRecording = useCallback(async (): Promise<void> => {
    setStatus("loading");
    setError(null);
    framesRef.current = [];
    frameIndexRef.current = 0;
    setFrameCount(0);

    try {
      // Dynamically import MediaPipe vision tasks (WASM bundle)
      const vision = await import("@mediapipe/tasks-vision");
      const { PoseLandmarker, FilesetResolver } = vision;

      const filesetResolver = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
      );
      const poseLandmarker = await PoseLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numPoses: 1,
      });
      poseRef.current = poseLandmarker;

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, frameRate: 30 },
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      startTimeRef.current = performance.now();
      setStatus("recording");

      const capture = () => {
        if (!videoRef.current || !poseRef.current) return;
        const now = performance.now();
        const timestampMs = now - startTimeRef.current;

        try {
          const result = poseRef.current.detectForVideo(videoRef.current, now);
          if (result.landmarks && result.landmarks[0]) {
            const lms = result.landmarks[0];
            // Only include body landmarks (indices 11–32)
            const relevant = lms.slice(11, 33).map((lm: any) => ({
              x: lm.x,
              y: lm.y,
              z: lm.z,
              visibility: lm.visibility ?? 1,
            }));
            framesRef.current.push({
              frame_index: frameIndexRef.current++,
              timestamp_ms: timestampMs,
              landmarks: relevant,
            });
            setFrameCount((c) => c + 1);
          }
        } catch {
          // Frame dropped — continue
        }

        rafRef.current = requestAnimationFrame(capture);
      };

      rafRef.current = requestAnimationFrame(capture);
    } catch (e: any) {
      setError(e.message ?? "Failed to start camera");
      setStatus("error");
    }
  }, [videoRef]);

  const stopRecording = useCallback((): PoseFrame[] => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (poseRef.current) {
      poseRef.current.close?.();
      poseRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStatus("done");
    return [...framesRef.current];
  }, [videoRef]);

  return { status, error, frameCount, startRecording, stopRecording };
}
