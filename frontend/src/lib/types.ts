export interface Participant {
  sessionId: string;
  name: string;
  color: string;
  cursorLine: number;
  cursorColumn: number;
}

export interface RoomSnapshot {
  roomId: string;
  content: string;
  language: string;
  revision: number;
  participants: Participant[];
  yourSessionId: string;
}

export interface EditBroadcast {
  content: string;
  originSessionId: string;
  revision: number;
}

export interface CursorBroadcast {
  sessionId: string;
  line: number;
  column: number;
}

export interface SessionInfo {
  sessionId: string;
}

export interface RunResult {
  status: string;
  stdout: string | null;
  stderr: string | null;
  compileOutput: string | null;
  time: string | null;
  memory: string | null;
  triggeredBy: string | null;
}

export interface RoomSummary {
  roomId: string;
  title: string;
  language: string;
  updatedAt: string;
  preview: string;
}

export interface AuthResponse {
  token: string;
  username: string;
  email: string;
}

export const SUPPORTED_LANGUAGES = [
  { id: "javascript", label: "JavaScript", executable: true },
  { id: "typescript", label: "TypeScript", executable: true },
  { id: "python", label: "Python", executable: true },
  { id: "java", label: "Java", executable: true },
  { id: "cpp", label: "C++", executable: true },
  { id: "csharp", label: "C#", executable: true },
  { id: "go", label: "Go", executable: true },
  { id: "sql", label: "SQL", executable: false },
  { id: "json", label: "JSON", executable: false },
  { id: "html", label: "HTML", executable: false },
  { id: "css", label: "CSS", executable: false },
  { id: "markdown", label: "Markdown", executable: false },
] as const;

export function isExecutableLanguage(language: string): boolean {
  return SUPPORTED_LANGUAGES.some((l) => l.id === language && l.executable);
}
