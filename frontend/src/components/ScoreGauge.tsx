import { useMemo } from "react";
import type { ScoreBreakdown } from "../utils/api";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface Props {
  score: ScoreBreakdown;
}

function PercentileRing({ value }: { value: number }) {
  const r = 70;
  const circ = 2 * Math.PI * r;
  const filled = (value / 100) * circ;
  const color = value >= 75 ? "#c9a84c" : value >= 50 ? "#6fa3d3" : "#e05c5c";

  return (
    <div className="relative flex items-center justify-center w-48 h-48">
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 160 160">
        <circle cx="80" cy="80" r={r} fill="none" stroke="#2a3f5f" strokeWidth="12" />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeDasharray={`${filled} ${circ - filled}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 1s ease" }}
        />
      </svg>
      <div className="text-center z-10">
        <div className="text-4xl font-display font-bold" style={{ color }}>
          {value.toFixed(0)}
        </div>
        <div className="text-xs text-brand-300 uppercase tracking-widest mt-1">percentile</div>
      </div>
    </div>
  );
}

export function ScoreGauge({ score }: Props) {
  const radarData = useMemo(
    () => [
      { subject: "Spatial", value: score.spatial_score },
      { subject: "Timing", value: score.timing_score },
      { subject: "Smoothness", value: score.smoothness_score },
    ],
    [score]
  );

  return (
    <div className="card space-y-6">
      <h2 className="font-display text-xl text-accent-400">Technique Score</h2>

      <div className="flex flex-col sm:flex-row items-center gap-8">
        <PercentileRing value={score.overall_percentile} />

        <div className="flex-1 w-full" style={{ height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData}>
              <PolarGrid stroke="#2a3f5f" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: "#9ec4e8", fontSize: 12 }} />
              <Radar
                name="Score"
                dataKey="value"
                stroke="#c9a84c"
                fill="#c9a84c"
                fillOpacity={0.25}
              />
              <Tooltip
                contentStyle={{ background: "#1b2838", border: "1px solid #2a3f5f", borderRadius: 8 }}
                formatter={(v: number) => [`${v.toFixed(1)}`, ""]}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        {[
          { label: "Spatial", val: score.spatial_score },
          { label: "Timing", val: score.timing_score },
          { label: "Smoothness", val: score.smoothness_score },
        ].map(({ label, val }) => (
          <div key={label} className="bg-brand-700 rounded-xl py-3">
            <div className="text-2xl font-bold text-brand-300">{val.toFixed(0)}</div>
            <div className="text-xs text-brand-400 mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-brand-300 uppercase tracking-wide">Feedback</h3>
        {score.feedback.map((f, i) => (
          <p key={i} className="text-sm text-brand-300 bg-brand-700 rounded-lg px-4 py-2.5">
            {f}
          </p>
        ))}
      </div>
    </div>
  );
}
