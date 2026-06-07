import { useState, useEffect } from "react";
import { Plus, Loader2 } from "lucide-react";
import { api, type TechniqueInfo } from "../utils/api";
import { TechniqueCard } from "../components/TechniqueCard";
import { useNavigate } from "react-router-dom";

export function TechniquesPage() {
  const [techniques, setTechniques] = useState<TechniqueInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      setTechniques(await api.listTechniques());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await api.createTechnique(name.trim(), desc.trim());
      setName(""); setDesc(""); setShowForm(false);
      load();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold">Techniques</h1>
          <p className="text-brand-400 text-sm mt-1">
            Manage your HEMA technique library.
          </p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={() => setShowForm(!showForm)}>
          <Plus size={16} />
          New Technique
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="card space-y-4">
          <h2 className="font-semibold">Create Technique</h2>
          <div className="space-y-2">
            <label className="text-sm text-brand-300">Name *</label>
            <input
              className="w-full bg-brand-700 border border-brand-600 rounded-lg px-3 py-2 text-sm outline-none focus:border-accent-500"
              placeholder="e.g. Zornhau, Longsword Guard..."
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-brand-300">Description</label>
            <textarea
              className="w-full bg-brand-700 border border-brand-600 rounded-lg px-3 py-2 text-sm outline-none focus:border-accent-500 resize-none"
              rows={2}
              placeholder="Optional description..."
              value={desc}
              onChange={e => setDesc(e.target.value)}
            />
          </div>
          <div className="flex gap-3">
            <button type="submit" className="btn-primary flex items-center gap-2" disabled={creating}>
              {creating && <Loader2 size={14} className="animate-spin" />}
              Create
            </button>
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-16 text-brand-400">
          <Loader2 size={28} className="animate-spin" />
        </div>
      ) : techniques.length === 0 ? (
        <div className="card text-center py-16 text-brand-400">
          <p>No techniques yet.</p>
          <p className="text-sm mt-1">Create your first technique to get started.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {techniques.map(t => (
            <TechniqueCard
              key={t.id}
              technique={t}
              onClick={() => navigate(`/train?technique=${t.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
