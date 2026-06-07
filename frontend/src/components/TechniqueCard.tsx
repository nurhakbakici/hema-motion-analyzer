import { Sword, BookOpen } from "lucide-react";
import type { TechniqueInfo } from "../utils/api";

interface Props {
  technique: TechniqueInfo;
  selected?: boolean;
  onClick: () => void;
}

export function TechniqueCard({ technique, selected, onClick }: Props) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left card hover:border-brand-500 transition-all duration-200 ${
        selected ? "border-accent-500 ring-1 ring-accent-500/40" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-brand-700 rounded-lg">
            <Sword size={18} className="text-accent-400" />
          </div>
          <div>
            <div className="font-semibold text-white">{technique.name}</div>
            {technique.description && (
              <div className="text-xs text-brand-400 mt-0.5 line-clamp-2">{technique.description}</div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs text-brand-400 shrink-0">
          <BookOpen size={12} />
          {technique.expert_count} refs
        </div>
      </div>
    </button>
  );
}
