package com.yash.collabeditor.config;

import com.yash.collabeditor.dto.RoomSnapshot;
import com.yash.collabeditor.model.Participant;
import com.yash.collabeditor.model.Room;
import com.yash.collabeditor.service.RoomService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.Optional;

@Component
@RequiredArgsConstructor
@Slf4j
public class WebSocketEventListener {

    private final RoomService roomService;
    private final SimpMessagingTemplate messagingTemplate;

    @EventListener
    public void handleDisconnect(SessionDisconnectEvent event) {
        SimpMessageHeaderAccessor headerAccessor = SimpMessageHeaderAccessor.wrap(event.getMessage());
        String sessionId = headerAccessor.getSessionId();
        if (sessionId == null) return;

        Optional<String> roomIdOpt = roomService.roomIdForSession(sessionId);
        Optional<Participant> removed = roomService.removeParticipantBySession(sessionId);

        if (roomIdOpt.isPresent() && removed.isPresent()) {
            String roomId = roomIdOpt.get();
            roomService.findRoom(roomId).ifPresent(room -> {
                RoomSnapshot snapshot = new RoomSnapshot(
                        room.getRoomId(),
                        room.getContent(),
                        room.getLanguage(),
                        room.getRevision().get(),
                        room.getParticipants().values(),
                        sessionId
                );
                messagingTemplate.convertAndSend("/topic/room/" + roomId, snapshot);
            });
            log.info("Session {} disconnected from room {}", sessionId, roomId);
        }
    }
}
