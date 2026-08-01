import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import Editor, { type OnMount } from "@monaco-editor/react";
import type editorNs from "monaco-editor";
import { useCollabSocket } from "../lib/useCollabSocket";
import { isExecutableLanguage, type CursorBroadcast, type RunResult } from "../lib/types";
import { runCode } from "../lib/api";
import ParticipantsList from "../components/ParticipantsList";
import LanguageSelector from "../components/LanguageSelector";
import OutputPanel from "../components/OutputPanel";

type MonacoEditor = editorNs.editor.IStandaloneCodeEditor;
type Monaco = typeof editorNs;

const DEBOUNCE_MS = 150;
// Matches the backend's autosave sweep interval (app.room.autosave-interval-ms).
// Purely a client-side heuristic for the "Saved" indicator — the actual save
// happens server-side regardless of whether this tab is open to see it.
const AUTOSAVE_INDICATOR_MS = 5500;

export default function EditorRoom() {
  const { roomId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const name = searchParams.get("name") || "";

  const editorRef = useRef<MonacoEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const isRemoteUpdate = useRef(false);
  const pendingContentRef = useRef<string | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveIndicatorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const decorationIds = useRef<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "pending" | "saving">("saved");

  const applyRemoteContent = useCallback((content: string) => {
    const editor = editorRef.current;
    if (!editor) {
      pendingContentRef.current = content;
      return;
    }
    const model = editor.getModel();
    if (!model || model.getValue() === content) return;

    const position = editor.getPosition();
    isRemoteUpdate.current = true;
    model.setValue(content);
    if (position) editor.setPosition(position);
    isRemoteUpdate.current = false;
  }, []);

  const remoteCursors = useRef<Map<string, CursorBroadcast>>(new Map());
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [showOutput, setShowOutput] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  const {
    status,
    errorMessage,
    mySessionId,
    participants,
    language,
    sendEdit,
    sendCursor,
    sendLanguage,
  } = useCollabSocket({
    roomId,
    name,
    onRemoteEdit: applyRemoteContent,
    onRemoteCursor: (cursor) => {
      remoteCursors.current.set(cursor.sessionId, cursor);
      renderCursorDecorations();
    },
    onRunResult: (result) => {
      setRunResult(result);
      setRunning(false);
      setShowOutput(true);
    },
  });

  useEffect(() => {
    if (!name) navigate("/");
  }, [name, navigate]);

  const renderCursorDecorations = useCallback(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const newDecorations: editorNs.editor.IModelDeltaDecoration[] = [];

    remoteCursors.current.forEach((cursor, sessionId) => {
      if (sessionId === mySessionId) return;
      const participant = participants.find((p) => p.sessionId === sessionId);
      if (!participant) return;

      injectCursorStyle(sessionId, participant.color);

      newDecorations.push({
        range: new monaco.Range(cursor.line, cursor.column, cursor.line, cursor.column),
        options: {
          className: `remote-cursor-${sessionId}`,
          beforeContentClassName: `remote-cursor-flag-${sessionId}`,
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        },
      });
    });

    decorationIds.current = editor.deltaDecorations(decorationIds.current, newDecorations);
  }, [mySessionId, participants]);

  useEffect(() => {
    renderCursorDecorations();
  }, [participants, renderCursorDecorations]);

  const handleEditorMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    if (pendingContentRef.current !== null) {
      editor.setValue(pendingContentRef.current);
      pendingContentRef.current = null;
    }

    editor.onDidChangeCursorPosition((e) => {
      sendCursor(e.position.lineNumber, e.position.column);
    });
  };

  const handleChange = (value: string | undefined) => {
    if (isRemoteUpdate.current) return;
    const content = value ?? "";

    setSaveState("pending");

    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      sendEdit(content);
      setSaveState("saving");

      if (saveIndicatorTimer.current) clearTimeout(saveIndicatorTimer.current);
      saveIndicatorTimer.current = setTimeout(() => setSaveState("saved"), AUTOSAVE_INDICATOR_MS);
    }, DEBOUNCE_MS);
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#/room/${roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable — silently ignore for MVP.
    }
  };

  const handleRun = async () => {
    const code = editorRef.current?.getValue() ?? "";
    setRunning(true);
    setRunError(null);
    setShowOutput(true);
    try {
      await runCode(roomId, language, code, name);
    } catch (e) {
      setRunning(false);
      setRunError(e instanceof Error ? e.message : "Couldn't run the code right now.");
    }
  };

  const statusColor =
    status === "connected" ? "bg-emerald-400" : status === "connecting" ? "bg-amber-400" : "bg-red-400";

  const statusLabel =
    status === "connected"
      ? "Connected"
      : status === "connecting"
      ? "Connecting…"
      : status === "disconnected"
      ? "Reconnecting…"
      : "Connection error";

  const saveLabel =
    saveState === "pending" ? "Editing…" : saveState === "saving" ? "Saving…" : "Saved";

  return (
    <div className="h-screen flex flex-col bg-black">
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-white/10 bg-white/[0.03] backdrop-blur-xl">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate("/")}
            className="text-white/40 hover:text-white transition-colors text-sm shrink-0"
          >
            ← Leave
          </button>
          <div className="w-px h-5 bg-white/10 shrink-0" />
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2 h-2 rounded-full ${statusColor} shrink-0`} />
            <span className="text-xs text-white/40 hidden sm:inline shrink-0">{statusLabel}</span>
            <span className="text-white/20 shrink-0">·</span>
            <button
              onClick={handleCopyLink}
              className="font-mono text-sm text-white/70 hover:text-white transition-colors truncate"
              title="Copy room link"
            >
              {roomId} {copied ? "✓ copied" : "⧉"}
            </button>
            <span className="text-white/20 shrink-0 hidden sm:inline">·</span>
            <span className="text-[11px] text-white/30 hidden sm:inline">{saveLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <LanguageSelector value={language} onChange={sendLanguage} />
          {isExecutableLanguage(language) && (
            <button
              onClick={handleRun}
              disabled={running}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500 text-black text-sm font-semibold px-4 py-1.5 hover:bg-emerald-400 transition-colors disabled:opacity-50"
            >
              {running ? "Running…" : "▶ Run"}
            </button>
          )}
          <ParticipantsList participants={participants} mySessionId={mySessionId} />
        </div>
      </header>

      {errorMessage && (
        <div className="px-4 py-2 bg-red-500/10 border-b border-red-500/20 text-red-300 text-sm">
          {errorMessage}
        </div>
      )}

      {runError && (
        <div className="px-4 py-2 bg-red-500/10 border-b border-red-500/20 text-red-300 text-sm flex items-center justify-between">
          {runError}
          <button onClick={() => setRunError(null)} className="text-red-300/60 hover:text-red-300">✕</button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0">
          <Editor
            height="100%"
            theme="vs-dark"
            language={language}
            defaultValue=""
            onMount={handleEditorMount}
            onChange={handleChange}
            options={{
              fontSize: 14,
              minimap: { enabled: true },
              automaticLayout: true,
              padding: { top: 16 },
              scrollBeyondLastLine: false,
            }}
          />
        </div>

        {showOutput && (
          <OutputPanel result={runResult} running={running} onClose={() => setShowOutput(false)} />
        )}
      </div>
    </div>
  );
}

const injectedStyles = new Set<string>();
function injectCursorStyle(sessionId: string, color: string) {
  if (injectedStyles.has(sessionId)) return;
  injectedStyles.add(sessionId);

  const style = document.createElement("style");
  style.innerHTML = `
    .remote-cursor-flag-${sessionId} {
      border-left: 2px solid ${color};
      margin-left: -1px;
    }
  `;
  document.head.appendChild(style);
}
