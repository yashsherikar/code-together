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
import { API_BASE_URL } from "./api";

export type ConnectionStatus = "idle" | "connecting" | "connected" | "disconnected" | "error";

interface UseCollabSocketOptions {
  roomId: string;
  name: string;
  onRemoteEdit: (content: string) => void;
  onRemoteCursor: (cursor: CursorBroadcast) => void;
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

      client.subscribe("/user/queue/session", (message: IMessage) => {
        const info: SessionInfo = JSON.parse(message.body);
        setMySessionId(info.sessionId);
      });

      client.subscribe("/user/queue/errors", (message: IMessage) => {
        setErrorMessage(message.body);
        setStatus("error");
      });

      client.subscribe(`/topic/room/${roomId}`, (message: IMessage) => {
        const snapshot: RoomSnapshot = JSON.parse(message.body);
        setParticipants(snapshot.participants);
        setLanguageState(snapshot.language);
        if (snapshot.revision >= lastAppliedRevision.current) {
          lastAppliedRevision.current = snapshot.revision;
          onRemoteEditRef.current(snapshot.content);
        }
      });

      client.subscribe(`/topic/room/${roomId}/edit`, (message: IMessage) => {
        const edit: EditBroadcast = JSON.parse(message.body);
        if (edit.revision <= lastAppliedRevision.current) return;
        lastAppliedRevision.current = edit.revision;
        onRemoteEditRef.current(edit.content);
      });

      client.subscribe(`/topic/room/${roomId}/cursor`, (message: IMessage) => {
        const cursor: CursorBroadcast = JSON.parse(message.body);
        onRemoteCursorRef.current(cursor);
      });

      client.subscribe(`/topic/room/${roomId}/run`, (message: IMessage) => {
        const result: RunResult = JSON.parse(message.body);
        onRunResultRef.current?.(result);
      });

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
