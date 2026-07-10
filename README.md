# CodeTogether — Real-Time Collaborative Code Editor

Write code with someone else, live, in the same editor — no sign-up, just a room code.
Built to explore real-time systems: WebSockets, pub/sub messaging, and multi-client state
synchronization, on top of a Spring Boot backend and a React/Monaco frontend.

> Live demo: _add your deployed link here_
> Backend repo runs on: Spring Boot 3 · WebSocket (STOMP) · Java 17
> Frontend runs on: React 18 · TypeScript · Vite · Monaco Editor (VS Code's editor)

---

## What it does

- **Create a room** → get a 6-character code → share it with anyone.
- Everyone in the room sees **the same code, updating live**, as each person types.
- **Colored cursors** show where each collaborator is working in the file.
- **Presence list** shows who's currently in the room.
- **Language switcher** (JavaScript, TypeScript, Python, Java, C++, C#, Go, SQL, JSON, HTML, CSS, Markdown) — changes syntax highlighting for everyone in the room instantly.
- **Run Code** — for executable languages (JS, TS, Python, Java, C++, C#, Go), hit Run to actually execute the code via [Judge0](https://judge0.com) and see stdout/stderr/compile errors, broadcast to everyone in the room.
- Rooms are ephemeral: no database, no accounts. A room is cleaned up automatically once everyone leaves and it's been idle for a while.

## Architecture

```
┌─────────────┐        WebSocket (STOMP over SockJS)        ┌──────────────────┐
│   React +   │ ◄──────────────────────────────────────────►│   Spring Boot      │
│   Monaco    │                                              │   WebSocket broker │
│  (frontend) │        REST (create / validate room)         │   + Room registry  │
└─────────────┘ ────────────────────────────────────────────►│   (in-memory)      │
                                                               └──────────────────┘
```

**Backend (`/backend`)**
- `RoomService` — in-memory registry of rooms (`ConcurrentHashMap`), participant tracking per WebSocket session, and a scheduled sweep that evicts empty rooms after a TTL.
- `RoomSocketController` — STOMP `@MessageMapping` handlers for `join`, `edit`, `cursor`, and `language` events. Broadcasts go out over `/topic/room/{roomId}` (full state) and `/topic/room/{roomId}/edit` (lightweight content diffs) so the editor doesn't have to re-render the whole participant list on every keystroke.
- `WebSocketEventListener` — cleans up a participant automatically when their WebSocket disconnects (tab closed, network drop, etc.).
- No database — rooms live in memory for the process lifetime. That's a deliberate MVP choice (see [Known Limitations](#known-limitations)).

**Frontend (`/frontend`)**
- `useCollabSocket` — a hook wrapping a single STOMP client connection: subscribes to a room's topics *before* announcing "join" (so the join broadcast, carrying full room state, is guaranteed to be received), and exposes `sendEdit` / `sendCursor` / `sendLanguage`.
- `EditorRoom` — wires Monaco's imperative editor API directly (rather than a fully-controlled `value` prop) so remote edits can update the model without resetting the local user's cursor position.
- Remote cursors are rendered as colored decorations directly in the Monaco editor.

## Why last-write-wins instead of OT/CRDT

This is the one architectural trade-off worth calling out explicitly: content sync here is
**last-write-wins with a monotonic revision counter**, not Operational Transformation or a CRDT
(like Yjs). For an MVP with a handful of collaborators in the same file, this is simple, easy to
reason about, and works well in practice. It is *not* what you'd want for Google-Docs-scale
concurrent editing, where two people type in the exact same spot in the same millisecond — a
proper OT/CRDT layer would be the next architectural step if this became a real product.

## Getting started

### Option A — Docker Compose (easiest)

```bash
docker compose up --build
```
Frontend: http://localhost:3000 · Backend: http://localhost:8081

### Option B — Run locally

**Backend** (requires Java 17+ and Maven):
```bash
cd backend
mvn spring-boot:run
```
Runs on `http://localhost:8081`.

**Frontend** (requires Node 20+):
```bash
cd frontend
cp .env.example .env   # defaults to http://localhost:8081, edit if needed
npm install
npm run dev
```
Runs on `http://localhost:5173`.

### "Run Code" — works out of the box, no signup needed

The Run button uses [Judge0](https://judge0.com)'s **free public instance** (`ce.judge0.com`) by default — no API key, no signup, no credit card. It's rate-limited for fair use, which is plenty for demo/portfolio traffic.

If you outgrow the public instance (or want dedicated capacity), you can point at a RapidAPI-hosted or self-hosted Judge0 instance instead by setting these environment variables before starting the backend:
```bash
export JUDGE0_BASE_URL=https://judge0-ce.p.rapidapi.com
export JUDGE0_API_KEY=your-rapidapi-key
```
This is entirely optional — the app works fully without it.

## Deploying

- **Backend**: any host that runs a Java process works (Railway, Render, an EC2 box, Fly.io). Just make sure `app.cors.allowed-origins` (in `application.yml`, or the `APP_CORS_ALLOWED_ORIGINS` env var) includes your deployed frontend's origin.
- **Frontend**: any static host (Vercel, Netlify, GitHub Pages). Set `VITE_API_BASE_URL` to your deployed backend's URL at build time. The app uses `HashRouter`, so it works on static hosts without any server-side rewrite rules.

## Known limitations

- **Last-write-wins sync**, not OT/CRDT — see above.
- **No persistence** — rooms and their content live only in server memory. Restarting the backend clears all active rooms. Adding Redis (for room state) or Postgres (for saved sessions) would be the natural next step.
- **Single backend instance** — the STOMP broker is in-memory (`enableSimpleBroker`), so this doesn't horizontally scale across multiple backend instances out of the box. Swapping in a message broker relay (RabbitMQ/ActiveMQ) would fix that.
- **No code execution** for SQL/JSON/HTML/CSS/Markdown — Judge0 doesn't run these as standalone programs, so the Run button only appears for actually-executable languages.
- **Shared public rate limits** — the default Judge0 instance (`ce.judge0.com`) is free but shared/rate-limited. Fine for demo/portfolio use; for heavier use, point at your own Judge0 instance (see above).
- **No authentication** — anyone with the room code can join. Fine for an MVP/demo; a real product would add room passwords or invite-only links.

## Tech stack

| Layer | Tech |
|---|---|
| Backend | Java 17, Spring Boot 3, Spring WebSocket (STOMP), Lombok, Judge0 (code execution) |
| Frontend | React 18, TypeScript, Vite, Monaco Editor, @stomp/stompjs, SockJS, Tailwind CSS |
| Infra | Docker, Docker Compose |

---

Built by [Yash Sherikar](https://github.com/yashsherikar)
