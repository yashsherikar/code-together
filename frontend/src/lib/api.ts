import type { AuthResponse, RoomSummary, RunResult } from "./types";
import { authHeader } from "./auth";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

async function parseJsonOrThrow(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Something went wrong. Please try again.");
  }
  return data;
}

export async function createRoom(): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/api/rooms`, {
    method: "POST",
    headers: { ...authHeader() },
  });
  const data = await parseJsonOrThrow(res);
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
  return parseJsonOrThrow(res) as Promise<RunResult>;
}

export async function myRooms(): Promise<RoomSummary[]> {
  const res = await fetch(`${API_BASE_URL}/api/rooms/mine`, {
    headers: { ...authHeader() },
  });
  return parseJsonOrThrow(res) as Promise<RoomSummary[]>;
}

export async function register(
  username: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password }),
  });
  return parseJsonOrThrow(res) as Promise<AuthResponse>;
}

export async function login(
  usernameOrEmail: string,
  password: string
): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernameOrEmail, password }),
  });
  return parseJsonOrThrow(res) as Promise<AuthResponse>;
}
