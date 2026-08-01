import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login, register } from "../lib/api";
import { saveAuth } from "../lib/auth";

export default function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const auth =
        mode === "login" ? await login(username, password) : await register(username, email, password);
      saveAuth(auth);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 overflow-hidden bg-black">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-emerald-400/10 rounded-full blur-[120px]" />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-white mb-1">
            {mode === "login" ? "Welcome back" : "Create an account"}
          </h1>
          <p className="text-white/40 text-sm">
            {mode === "login"
              ? "Log in to see your saved rooms."
              : "Save your rooms and pick up where you left off."}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white/[0.04] border border-white/10 rounded-2xl p-6 space-y-4 backdrop-blur-xl"
        >
          <div>
            <label className="block text-xs uppercase tracking-wider text-white/40 mb-2">
              Username{mode === "login" && " or Email"}
            </label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2.5 text-white outline-none focus:border-white/30 focus:ring-2 focus:ring-white/10 transition-all"
            />
          </div>

          {mode === "register" && (
            <div>
              <label className="block text-xs uppercase tracking-wider text-white/40 mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2.5 text-white outline-none focus:border-white/30 focus:ring-2 focus:ring-white/10 transition-all"
              />
            </div>
          )}

          <div>
            <label className="block text-xs uppercase tracking-wider text-white/40 mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === "register" ? 8 : undefined}
              className="w-full rounded-lg bg-black/60 border border-white/10 px-4 py-2.5 text-white outline-none focus:border-white/30 focus:ring-2 focus:ring-white/10 transition-all"
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-white text-black font-semibold py-2.5 hover:bg-white/90 transition-all disabled:opacity-50"
          >
            {loading ? "Please wait…" : mode === "login" ? "Log In" : "Sign Up"}
          </button>
        </form>

        <p className="text-center text-white/40 text-sm mt-5">
          {mode === "login" ? "New here?" : "Already have an account?"}{" "}
          <button
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError(null);
            }}
            className="text-white hover:underline font-medium"
          >
            {mode === "login" ? "Create an account" : "Log in"}
          </button>
        </p>

        <p className="text-center mt-4">
          <button onClick={() => navigate("/")} className="text-white/30 hover:text-white/60 text-sm transition-colors">
            ← Continue as guest instead
          </button>
        </p>
      </div>
    </div>
  );
}
