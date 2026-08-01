# CodeTogether — Real-Time Collaborative Code Editor

Write code with someone else, live, in the same editor. Create an account to save your
sessions and pick them up later, or jump in as a guest with just a room code — no
sign-up required either way.

> Live demo: _add your deployed link here_

---

## What it does

- **Create a room** → get a 6-character code → share it with anyone.
- Everyone in the room sees **the same code, updating live**, as each person types.
- **Colored cursors** show where each collaborator is working in the file.
- **Presence list** shows who's currently in the room.
- **Language switcher** (JavaScript, TypeScript, Python, Java, C++, C#, Go, SQL, JSON, HTML, CSS, Markdown).
- **Run Code** — for executable languages, hit Run to execute via [Judge0](https://judge0.com) and see stdout/stderr/compile errors, broadcast to everyone in the room.
- **Accounts + saved rooms** — log in and every room you create is saved to your account, so you can close the tab and come back to it later from "My Rooms." Guests can still create/join rooms freely; they just won't show up in anyone's saved list.
- **Autosave** — like VS Code, content is saved automatically every few seconds while you type, not on every keystroke.
- **Rate limiting** — login/register and code execution are rate-limited per IP to prevent abuse.

## Architecture

This is a proper layered Spring Boot app, not a script:

```
Controller  →  Service  →  Repository  →  Database
   ↑              ↑
 DTOs      In-memory "hot" session state (live WebSocket collaboration)
```

**`entity/`** — JPA entities, the durable database schema: `User`, `RoomEntity`.

**`repository/`** — Spring Data JPA repositories (`UserRepository`, `RoomRepository`) — no hand-written SQL.

**`model/`** — the in-memory, "hot" representation of an actively-collaborated-on room
(`Room`, `Participant`). Every keystroke updates this directly, with zero database I/O
on the typing path.

**`service/`** — business logic:
- `UserService` — registration/login, password hashing.
- `RoomService` — hybrid cache: looks a room up in memory first, falling back to
  loading it from the database (e.g. after a server restart) and re-hydrating the cache.
- `RoomPersistenceService` — a scheduled job that flushes rooms marked "dirty" to the
  database every few seconds. This is the autosave: a burst of keystrokes becomes one
  write, not hundreds.
- `Judge0Service` — proxies code execution to Judge0's sandboxed runners.

**`controller/`** — REST endpoints (`AuthController`, `RoomRestController`, `RunController`)
and the STOMP/WebSocket message handlers (`RoomSocketController`) for real-time sync.

**`security/`** — JWT issuing/validation (`JwtService`), an optional-auth filter
(`JwtAuthFilter` — invalid/missing tokens don't block guest access), and the
Spring Security filter chain (`SecurityConfig`).

**`config/`** — cross-cutting concerns: WebSocket setup, CORS, rate limiting
(`RateLimitFilter`), global exception handling.

### Why two representations of a "room"?

`RoomEntity` (database) and `Room` (in-memory) look similar but serve different jobs.
Every keystroke touches the in-memory `Room` — fast, no I/O. A scheduled job flushes
*dirty* in-memory rooms to `RoomEntity` every few seconds. This "hot cache + durable
store" split is the same pattern real collaborative editors use — it's the difference
between "the app works" and "the app survives 50 people typing at once."

### Auth is optional, not required

Registering gets you a **JWT** and a **"My Rooms" list** — but you can create and join
rooms as a guest with zero friction, same as before. `JwtAuthFilter` treats a
missing/invalid token as "anonymous," not an error, so most endpoints stay open. Only
`/api/rooms/mine` requires a logged-in user (enforced in `SecurityConfig`).

### Why last-write-wins instead of OT/CRDT

Content sync is **last-write-wins with a monotonic revision counter**, not Operational
Transformation or a CRDT (like Yjs). For a handful of collaborators in the same file,
this is simple and works well in practice. It's not what you'd want for Google-Docs-scale
concurrent editing where two people type in the exact same spot in the same millisecond —
a proper OT/CRDT layer would be the next step if this became a real product.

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
Runs on `http://localhost:8081`. On first run it creates a file-based H2 database at
`backend/data/collabeditor.mv.db` — no separate DB install needed.

**Frontend** (requires Node 20+):
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Runs on `http://localhost:5173`.

### "Run Code" — works out of the box

Uses Judge0's free public instance (`ce.judge0.com`) by default — no signup needed.
See `judge0.*` in `application.yml` to point at RapidAPI or a self-hosted instance instead.

## Deploying

- **Backend**: any host that runs a Java process (Render, Railway, Fly.io, an EC2 box).
  Set `APP_CORS_ALLOWED_ORIGINS` to your deployed frontend's URL, and `JWT_SECRET` to a
  real random 32+ character string (don't use the dev default in production).

  ⚠️ **Important if you deploy the H2 file DB as-is**: most free-tier hosts (including
  Render's free web services) have an **ephemeral filesystem** — anything written to disk
  is wiped on every restart/redeploy. The H2 file database will *not* actually persist
  across deploys there. For real production persistence, either (a) attach a persistent
  disk if your host offers one, or (b) point `DB_URL`/`DB_DRIVER`/`DB_USERNAME`/`DB_PASSWORD`
  at a real hosted Postgres instance instead (Render, Supabase, and Neon all have free
  Postgres tiers) — the JPA/Hibernate layer doesn't care which database it's talking to.

- **Frontend**: any static host (Vercel, Netlify, GitHub Pages). Set `VITE_API_BASE_URL`
  to your deployed backend's URL at build time. Uses `HashRouter`, so it works on static
  hosts with no server-side rewrite rules needed.

## Known limitations

- **Last-write-wins sync**, not OT/CRDT — see above.
- **Single backend instance** — the STOMP broker and rate limiter are in-memory, so this
  doesn't horizontally scale across multiple instances out of the box. A Redis-backed
  rate limiter and a STOMP relay (RabbitMQ) would be the next steps for that.
- **No password reset / email verification** — registration/login only. Fine for a
  portfolio demo; a real product would add these.
- **No code execution** for SQL/JSON/HTML/CSS/Markdown — Judge0 doesn't run these as
  standalone programs.
- **Shared public rate limits on Judge0** — the default instance is free but shared;
  point at your own instance for heavier use.

## Tech stack

| Layer | Tech |
|---|---|
| Backend | Java 17, Spring Boot 3, Spring WebSocket (STOMP), Spring Security, Spring Data JPA, JWT (jjwt), Bucket4j (rate limiting), H2, Lombok, Judge0 |
| Frontend | React 18, TypeScript, Vite, Monaco Editor, @stomp/stompjs, SockJS, Tailwind CSS |
| Infra | Docker, Docker Compose |

---

Built by [Yash Sherikar](https://github.com/yashsherikar)
