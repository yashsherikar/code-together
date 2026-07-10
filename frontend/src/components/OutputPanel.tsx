import type { RunResult } from "../lib/types";

interface Props {
  result: RunResult | null;
  running: boolean;
  onClose: () => void;
}

function statusColor(status: string): string {
  const s = status.toLowerCase();
  if (s.includes("accepted") || s.includes("success")) return "text-emerald-400 border-emerald-400/30 bg-emerald-400/10";
  if (s.includes("compilation")) return "text-amber-400 border-amber-400/30 bg-amber-400/10";
  if (s.includes("time limit")) return "text-orange-400 border-orange-400/30 bg-orange-400/10";
  return "text-red-400 border-red-400/30 bg-red-400/10";
}

export default function OutputPanel({ result, running, onClose }: Props) {
  return (
    <div className="border-t border-white/10 bg-[#050607] flex flex-col" style={{ height: 220 }}>
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs uppercase tracking-wider text-white/40 font-mono">Output</span>
          {result && !running && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${statusColor(result.status)}`}>
              {result.status}
            </span>
          )}
          {result && !running && (result.time || result.memory) && (
            <span className="text-[10px] text-white/30 font-mono">
              {result.time && `${result.time}s`} {result.memory && `· ${result.memory} KB`}
            </span>
          )}
          {result?.triggeredBy && !running && (
            <span className="text-[10px] text-white/30">Ran by {result.triggeredBy}</span>
          )}
        </div>
        <button onClick={onClose} className="text-white/40 hover:text-white text-sm transition-colors">
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-auto px-4 py-3 font-mono text-[13px] leading-relaxed">
        {running && <p className="text-white/40">Running…</p>}

        {!running && result?.compileOutput && (
          <pre className="text-amber-300 whitespace-pre-wrap">{result.compileOutput}</pre>
        )}
        {!running && result?.stdout && (
          <pre className="text-white/80 whitespace-pre-wrap">{result.stdout}</pre>
        )}
        {!running && result?.stderr && (
          <pre className="text-red-400 whitespace-pre-wrap">{result.stderr}</pre>
        )}
        {!running && result && !result.stdout && !result.stderr && !result.compileOutput && (
          <p className="text-white/30">(no output)</p>
        )}
      </div>
    </div>
  );
}
