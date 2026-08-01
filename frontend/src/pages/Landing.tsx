import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createRoom, myRooms, roomExists } from "../lib/api";
import { getUsername, isLoggedIn, logout } from "../lib/auth";
import type { RoomSummary } from "../lib/types";

const NAME_STORAGE_KEY = "collab-editor:display-name";

export default function Landing() {
  const navigate = useNavigate();
  const loggedIn = isLoggedIn();
  const username = getUsername();

  const [name, setName] = useState(() => localStorage.getItem(NAME_STORAGE_KEY) || username || "");
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(loggedIn);

  useEffect(() => {
    if (!loggedIn) return;
    myRooms()
      .then(setRooms)
      .catch(() => setRooms([]))
      .finally(() => setRoomsLoading(false));
  }, [loggedIn]);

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

  const handleLogout = () => {
    logout();
    window.location.reload();
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 overflow-hidden bg-black py-16">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-emerald-400/10 rounded-full blur-[120px]" />
      </div>

      <div className="absolute top-6 right-6 z-10">
        {loggedIn ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-white/50">
              Signed in as <span className="text-white font-medium">{username}</span>
            </span>
            <button onClick={handleLogout} className="text-white/40 hover:text-white transition-colors">
              Log out
            </button>
          </div>
        ) : (
          <button
            onClick={() => navigate("/auth")}
            className="text-sm text-white/60 hover:text-white transition-colors border border-white/10 rounded-full px-4 py-1.5 hover:border-white/30"
          >
            Log in / Sign up
          </button>
        )}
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

        <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-6 space-y-5 backdrop-blur-xl shadow-[0_0_60px_-15px_rgba(255,255,255,0.08)]">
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

      {loggedIn && (
        <div className="relative w-full max-w-md mt-10">
          <h2 className="text-xs uppercase tracking-wider text-white/40 mb-3 px-1">My Rooms</h2>

          {roomsLoading && <p className="text-white/30 text-sm px-1">Loading…</p>}

          {!roomsLoading && rooms.length === 0 && (
            <p className="text-white/30 text-sm px-1">
              No saved rooms yet — create one above and it'll show up here.
            </p>
          )}

          <div className="space-y-2">
            {rooms.map((room) => (
              <button
                key={room.roomId}
                onClick={() => navigate(`/room/${room.roomId}?name=${encodeURIComponent(name || username || "")}`)}
                className="w-full text-left bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 hover:border-white/25 hover:bg-white/[0.06] transition-all group"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-sm text-white/80 tracking-wider">{room.roomId}</span>
                  <span className="text-[10px] uppercase tracking-wider text-white/30">{room.language}</span>
                </div>
                <p className="text-xs text-white/40 truncate font-mono group-hover:text-white/60 transition-colors">
                  {room.preview}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
