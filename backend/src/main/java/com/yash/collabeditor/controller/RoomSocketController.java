package com.yash.collabeditor.controller;

import com.yash.collabeditor.dto.*;
import com.yash.collabeditor.model.Participant;
import com.yash.collabeditor.model.Room;
import com.yash.collabeditor.service.RoomService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendToUser;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;


@Controller
@RequiredArgsConstructor
@Slf4j
public class RoomSocketController {

    private final RoomService roomService;
    private final SimpMessagingTemplate messagingTemplate;

    @MessageMapping("/room/{roomId}/join")
    public void join(@DestinationVariable String roomId,
                      @Payload JoinMessage message,
                      SimpMessageHeaderAccessor headerAccessor) {
        String roomIdUpper = roomId.toUpperCase();
        String sessionId = headerAccessor.getSessionId();

        Room room = roomService.findRoom(roomIdUpper)
                .orElseThrow(() -> new IllegalArgumentException("Room not found: " + roomIdUpper));

        roomService.addParticipant(roomIdUpper, sessionId, message.getName());

        // Tell this client its own session id privately (used to tell "me" apart from others).
        // Works for anonymous (unauthenticated) STOMP sessions: Spring resolves user-destinations
        // by session id when no security Principal is present.
        messagingTemplate.convertAndSendToUser(sessionId, "/queue/session", new SessionInfo(sessionId));

        broadcastSnapshot(room, sessionId);

        log.info("Session {} joined room {}", sessionId, roomIdUpper);
    }

    public record SessionInfo(String sessionId) {}

    @MessageMapping("/room/{roomId}/edit")
    public void edit(@DestinationVariable String roomId,
                      @Payload EditMessage message,
                      SimpMessageHeaderAccessor headerAccessor) {
        String roomIdUpper = roomId.toUpperCase();
        String sessionId = headerAccessor.getSessionId();

        Room room = roomService.findRoom(roomIdUpper).orElse(null);
        if (room == null) return;

        long revision = room.applyEdit(message.getContent());

        EditMessage broadcast = new EditMessage();
        broadcast.setContent(message.getContent());
        broadcast.setOriginSessionId(sessionId);
        broadcast.setRevision(revision);

        messagingTemplate.convertAndSend("/topic/room/" + roomIdUpper + "/edit", broadcast);
    }

    @MessageMapping("/room/{roomId}/cursor")
    public void cursor(@DestinationVariable String roomId,
                        @Payload CursorMessage message,
                        SimpMessageHeaderAccessor headerAccessor) {
        String roomIdUpper = roomId.toUpperCase();
        String sessionId = headerAccessor.getSessionId();

        Room room = roomService.findRoom(roomIdUpper).orElse(null);
        if (room == null) return;

        Participant participant = room.getParticipants().get(sessionId);
        if (participant != null) {
            participant.setCursorLine(message.getLine());
            participant.setCursorColumn(message.getColumn());
        }

        CursorBroadcast broadcast = new CursorBroadcast(sessionId, message.getLine(), message.getColumn());
        messagingTemplate.convertAndSend("/topic/room/" + roomIdUpper + "/cursor", broadcast);
    }

    @MessageMapping("/room/{roomId}/language")
    public void language(@DestinationVariable String roomId,
                          @Payload LanguageMessage message,
                          SimpMessageHeaderAccessor headerAccessor) {
        String roomIdUpper = roomId.toUpperCase();
        String sessionId = headerAccessor.getSessionId();

        Room room = roomService.findRoom(roomIdUpper).orElse(null);
        if (room == null) return;

        room.setLanguage(message.getLanguage());
        broadcastSnapshot(room, sessionId);
    }

    private void broadcastSnapshot(Room room, String requestingSessionId) {
        RoomSnapshot snapshot = new RoomSnapshot(
                room.getRoomId(),
                room.getContent(),
                room.getLanguage(),
                room.getRevision().get(),
                room.getParticipants().values(),
                requestingSessionId
        );
        messagingTemplate.convertAndSend("/topic/room/" + room.getRoomId(), snapshot);
    }

    @MessageExceptionHandler
    @SendToUser("/queue/errors")
    public String handleException(Throwable exception, SimpMessageHeaderAccessor headerAccessor) {
        log.warn("STOMP error for session {}: {}", headerAccessor.getSessionId(), exception.getMessage());
        return exception.getMessage() != null ? exception.getMessage() : "Something went wrong.";
    }
}
