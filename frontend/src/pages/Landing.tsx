import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createRoom, roomExists } from "../lib/api";

const NAME_STORAGE_KEY = "collab-editor:display-name";

export default function Landing() {
  const navigate = useNavigate();
  const [name, setName] = useState(() => localStorage.getItem(NAME_STORAGE_KEY) || "");
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persistName = (value: string) => {
    setName(value);
    localStorage.setItem(NAME_STORAGE_KEY, value);
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      setError("Enter a display name first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const roomId = await createRoom();
      navigate(`/room/${roomId}?name=${encodeURIComponent(name.trim())}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!name.trim()) {
      setError("Enter a display name first.");
      return;
    }
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setError("Enter a room code to join.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const exists = await roomExists(code);
      if (!exists) {
        setError(`Room "${code}" doesn't exist or has ended.`);
        return;
      }
      navigate(`/room/${code}?name=${encodeURIComponent(name.trim())}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 overflow-hidden bg-black">
      {/* Ambient background glows */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-emerald-400/10 rounded-full blur-[120px]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 mb-4 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-xs uppercase tracking-[0.2em] text-white/50">
            Live · Real-time · Multiplayer
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2 tracking-tight">
            Collaborative Code Editor
          </h1>
          <p className="text-white/50 text-sm">
            Write code together in real time. No sign-up, just a room code.
          </p>
        </div>

        <div
          className="bg-white/[0.04] border border-white/10 rounded-2xl p-6 space-y-5 backdrop-blur-xl shadow-[0_0_60px_-15px_rgba(255,255,255,0.08)]"
        >
          <div>
            <label className="block text-xs uppercase tracking-wider text-white/40 mb-2">
              Your display name
            </label>
            <input
              value={name}
              onChange={(e) => persistName(e.target.value)}
              placeholder="e.g. Yash"
              maxLength={24}
              className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2.5 text-white placeholder-white/25 outline-none focus:border-white/30 focus:ring-2 focus:ring-white/10 transition-all"
            />
          </div>

          <button
            onClick={handleCreate}
            disabled={loading}
            className="w-full rounded-lg bg-white text-black font-semibold py-2.5 hover:bg-white/90 hover:shadow-[0_0_30px_-8px_rgba(255,255,255,0.5)] transition-all disabled:opacity-50"
          >
            {loading ? "Creating…" : "Create New Room"}
          </button>

          <div className="flex items-center gap-3 text-white/25 text-xs">
            <div className="flex-1 h-px bg-white/10" />
            OR
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <div className="flex gap-2">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ROOM CODE"
              maxLength={6}
              className="flex-1 rounded-lg bg-black/60 border border-white/10 px-4 py-2.5 text-white placeholder-white/25 outline-none focus:border-white/30 focus:ring-2 focus:ring-white/10 transition-all tracking-[0.2em] font-mono uppercase"
            />
            <button
              onClick={handleJoin}
              disabled={loading}
              className="rounded-lg border border-white/15 text-white px-5 font-medium hover:bg-white/10 hover:border-white/30 transition-all disabled:opacity-50"
            >
              Join
            </button>
          </div>

          {error && <p className="text-red-400 text-sm text-center">{error}</p>}
        </div>

        <p className="text-center text-white/25 text-xs mt-6">
          Built by Yash Sherikar · Spring Boot (WebSocket/STOMP) + React + Monaco
        </p>
      </div>
    </div>
  );
}
