package com.yash.collabeditor.service;

import com.yash.collabeditor.dto.RoomSummary;
import com.yash.collabeditor.entity.RoomEntity;
import com.yash.collabeditor.model.Participant;
import com.yash.collabeditor.model.Room;
import com.yash.collabeditor.repository.RoomRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Manages rooms across two layers:
 *  - an in-memory "hot" cache ({@link Room}) that every WebSocket edit touches directly, and
 *  - the durable {@link RoomEntity} table, flushed periodically by {@link RoomPersistenceService}.
 *
 * A room is looked up in memory first; if it's not there (e.g. the server
 * restarted, or this instance never saw it), we fall back to loading it
 * from the database and re-hydrating the in-memory cache.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RoomService {

    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
    private static final int ROOM_ID_LENGTH = 6;
    private final SecureRandom random = new SecureRandom();

    private final RoomRepository roomRepository;

    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private final Map<String, String> sessionToRoom = new ConcurrentHashMap<>();

    public Room createRoom(UUID ownerId) {
        String id = generateRoomId();

        Room room = new Room(id);
        room.setOwnerId(ownerId);
        rooms.put(id, room);

        RoomEntity entity = new RoomEntity();
        entity.setRoomId(id);
        entity.setOwnerId(ownerId);
        roomRepository.save(entity);

        return room;
    }

    public Optional<Room> findRoom(String roomId) {
        Room cached = rooms.get(roomId);
        if (cached != null) return Optional.of(cached);

        return roomRepository.findById(roomId).map(entity -> {
            Room restored = new Room(entity.getRoomId());
            restored.setOwnerId(entity.getOwnerId());
            restored.restoreFrom(entity.getContent(), entity.getLanguage(), entity.getTitle());
            rooms.put(entity.getRoomId(), restored);
            log.info("Restored room {} from database (server restart or cold cache)", roomId);
            return restored;
        });
    }

    public boolean roomExists(String roomId) {
        return rooms.containsKey(roomId) || roomRepository.existsById(roomId);
    }

    public Participant addParticipant(String roomId, String sessionId, String name) {
        Room room = rooms.get(roomId);
        if (room == null) {
            throw new IllegalArgumentException("Room not found: " + roomId);
        }
        String color = PALETTE[Math.abs(sessionId.hashCode()) % PALETTE.length];
        Participant participant = new Participant(sessionId, sanitizeName(name), color, 1, 1);
        room.getParticipants().put(sessionId, participant);
        sessionToRoom.put(sessionId, roomId);
        return participant;
    }

    public Optional<Participant> removeParticipantBySession(String sessionId) {
        String roomId = sessionToRoom.remove(sessionId);
        if (roomId == null) return Optional.empty();

        Room room = rooms.get(roomId);
        if (room == null) return Optional.empty();

        return Optional.ofNullable(room.getParticipants().remove(sessionId));
        // Note: we deliberately do NOT remove the room from the in-memory cache
        // just because it's empty — RoomPersistenceService's sweep handles that,
        // and only after making sure the latest content has been saved.
    }

    public Optional<String> roomIdForSession(String sessionId) {
        return Optional.ofNullable(sessionToRoom.get(sessionId));
    }

    public List<RoomSummary> getRoomsForUser(UUID ownerId) {
        return roomRepository.findByOwnerIdOrderByUpdatedAtDesc(ownerId).stream()
                .map(e -> new RoomSummary(
                        e.getRoomId(),
                        e.getTitle(),
                        e.getLanguage(),
                        e.getUpdatedAt(),
                        preview(e.getContent())
                ))
                .toList();
    }

    /** All rooms currently held in the hot cache — used by the autosave sweep. */
    Map<String, Room> activeRooms() {
        return rooms;
    }

    /** Evicts empty, long-idle rooms from the in-memory cache (DB record is untouched). */
    public void evictStaleRooms(Duration ttl) {
        Instant cutoff = Instant.now().minus(ttl);
        rooms.entrySet().removeIf(entry -> {
            Room room = entry.getValue();
            return room.isEmpty() && !room.isDirty() && room.getLastActivity().isBefore(cutoff);
        });
    }

    private String generateRoomId() {
        String id;
        do {
            StringBuilder sb = new StringBuilder(ROOM_ID_LENGTH);
            for (int i = 0; i < ROOM_ID_LENGTH; i++) {
                sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
            }
            id = sb.toString();
        } while (rooms.containsKey(id) || roomRepository.existsById(id));
        return id;
    }

    private String sanitizeName(String name) {
        if (name == null || name.isBlank()) return "Anonymous";
        String trimmed = name.strip();
        return trimmed.length() > 24 ? trimmed.substring(0, 24) : trimmed;
    }

    private String preview(String content) {
        if (content == null || content.isBlank()) return "(empty)";
        String oneLine = content.strip().replaceAll("\\s+", " ");
        return oneLine.length() > 80 ? oneLine.substring(0, 80) + "…" : oneLine;
    }

    private static final String[] PALETTE = {
            "#F87171", "#FB923C", "#FBBF24", "#A3E635",
            "#34D399", "#22D3EE", "#60A5FA", "#A78BFA",
            "#F472B6", "#FB7185"
    };
}
