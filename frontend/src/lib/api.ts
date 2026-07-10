import { API_BASE_URL } from "./useCollabSocket";
import type { RunResult } from "./types";

export async function createRoom(): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/api/rooms`, { method: "POST" });
  if (!res.ok) throw new Error("Could not create a room right now.");
  const data = await res.json();
  return data.roomId as string;
}

export async function roomExists(roomId: string): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/api/rooms/${roomId}/exists`);
  if (!res.ok) return false;
  const data = await res.json();
  return Boolean(data.exists);
}

export async function runCode(
  roomId: string,
  language: string,
  code: string,
  triggeredBy: string
): Promise<RunResult> {
  const res = await fetch(`${API_BASE_URL}/api/rooms/${roomId}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ language, code, triggeredBy }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Couldn't run the code right now.");
  }
  return data as RunResult;
}
