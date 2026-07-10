import { useCallback, useEffect, useRef, useState } from "react";
import { Client, type IMessage } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import type {
  CursorBroadcast,
  EditBroadcast,
  Participant,
  RoomSnapshot,
  RunResult,
  SessionInfo,
} from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

export type ConnectionStatus = "idle" | "connecting" | "connected" | "disconnected" | "error";

interface UseCollabSocketOptions {
  roomId: string;
  name: string;
  /** Called whenever a remote edit arrives (not one this client originated). */
  onRemoteEdit: (content: string) => void;
  /** Called whenever another participant's cursor moves. */
  onRemoteCursor: (cursor: CursorBroadcast) => void;
  /** Called whenever a "Run Code" result comes back for this room. */
  onRunResult?: (result: RunResult) => void;
}

interface UseCollabSocketResult {
  status: ConnectionStatus;
  errorMessage: string | null;
  mySessionId: string | null;
  participants: Participant[];
  language: string;
  sendEdit: (content: string) => void;
  sendCursor: (line: number, column: number) => void;
  sendLanguage: (language: string) => void;
}

/**
 * Manages a single STOMP-over-WebSocket connection to a collaborative room.
 *
 * Connection sequence matters: we subscribe to the room's topics BEFORE
 * sending the "join" message, so the join broadcast (which carries the
 * full room snapshot) is guaranteed to be received by this client too.
 */
export function useCollabSocket({
  roomId,
  name,
  onRemoteEdit,
  onRemoteCursor,
  onRunResult,
}: UseCollabSocketOptions): UseCollabSocketResult {
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mySessionId, setMySessionId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [language, setLanguageState] = useState("javascript");

  const clientRef = useRef<Client | null>(null);
  const lastAppliedRevision = useRef(0);

  // Keep the latest callbacks in refs so the connect effect doesn't need to
  // re-run (and reconnect) every time a parent re-renders with new closures.
  const onRemoteEditRef = useRef(onRemoteEdit);
  const onRemoteCursorRef = useRef(onRemoteCursor);
  const onRunResultRef = useRef(onRunResult);
  onRemoteEditRef.current = onRemoteEdit;
  onRemoteCursorRef.current = onRemoteCursor;
  onRunResultRef.current = onRunResult;

  useEffect(() => {
    if (!roomId || !name) return;

    setStatus("connecting");
    setErrorMessage(null);

    const client = new Client({
      webSocketFactory: () => new SockJS(`${API_BASE_URL}/ws`) as unknown as WebSocket,
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
    });

    client.onConnect = () => {
      setStatus("connected");

      // 1) Learn our own session id (private queue).
      client.subscribe("/user/queue/session", (message: IMessage) => {
        const info: SessionInfo = JSON.parse(message.body);
        setMySessionId(info.sessionId);
      });

      // 2) Private error channel.
      client.subscribe("/user/queue/errors", (message: IMessage) => {
        setErrorMessage(message.body);
        setStatus("error");
      });

      // 3) Full-state snapshot: sent on join / leave / language change.
      client.subscribe(`/topic/room/${roomId}`, (message: IMessage) => {
        const snapshot: RoomSnapshot = JSON.parse(message.body);
        setParticipants(snapshot.participants);
        setLanguageState(snapshot.language);
        if (snapshot.revision >= lastAppliedRevision.current) {
          lastAppliedRevision.current = snapshot.revision;
          onRemoteEditRef.current(snapshot.content);
        }
      });

      // 4) Lightweight content edits.
      client.subscribe(`/topic/room/${roomId}/edit`, (message: IMessage) => {
        const edit: EditBroadcast = JSON.parse(message.body);
        if (edit.revision <= lastAppliedRevision.current) return;
        lastAppliedRevision.current = edit.revision;
        onRemoteEditRef.current(edit.content);
      });

      // 5) Remote cursor positions.
      client.subscribe(`/topic/room/${roomId}/cursor`, (message: IMessage) => {
        const cursor: CursorBroadcast = JSON.parse(message.body);
        onRemoteCursorRef.current(cursor);
      });

      // 6) "Run Code" results, broadcast to everyone in the room.
      client.subscribe(`/topic/room/${roomId}/run`, (message: IMessage) => {
        const result: RunResult = JSON.parse(message.body);
        onRunResultRef.current?.(result);
      });

      // Now that subscriptions are live, announce ourselves.
      client.publish({
        destination: `/app/room/${roomId}/join`,
        body: JSON.stringify({ name }),
      });
    };

    client.onStompError = (frame) => {
      setStatus("error");
      setErrorMessage(frame.headers["message"] || "Connection error.");
    };

    client.onWebSocketClose = () => {
      setStatus((prev) => (prev === "error" ? prev : "disconnected"));
    };

    client.activate();
    clientRef.current = client;

    return () => {
      client.deactivate();
      clientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, name]);

  const sendEdit = useCallback(
    (content: string) => {
      clientRef.current?.publish({
        destination: `/app/room/${roomId}/edit`,
        body: JSON.stringify({ content }),
      });
    },
    [roomId]
  );

  const sendCursor = useCallback(
    (line: number, column: number) => {
      clientRef.current?.publish({
        destination: `/app/room/${roomId}/cursor`,
        body: JSON.stringify({ line, column }),
      });
    },
    [roomId]
  );

  const sendLanguage = useCallback(
    (newLanguage: string) => {
      setLanguageState(newLanguage);
      clientRef.current?.publish({
        destination: `/app/room/${roomId}/language`,
        body: JSON.stringify({ language: newLanguage }),
      });
    },
    [roomId]
  );

  return {
    status,
    errorMessage,
    mySessionId,
    participants,
    language,
    sendEdit,
    sendCursor,
    sendLanguage,
  };
}

export { API_BASE_URL };
