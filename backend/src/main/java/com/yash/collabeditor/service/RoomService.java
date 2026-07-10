package com.yash.collabeditor.service;

import com.yash.collabeditor.model.Participant;
import com.yash.collabeditor.model.Room;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RoomService {

    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid confusion
    private static final int ROOM_ID_LENGTH = 6;
    private final SecureRandom random = new SecureRandom();

    private final Map<String, Room> rooms = new ConcurrentHashMap<>();

    /** Maps a STOMP session id to the room it currently belongs to, for cleanup on disconnect. */
    private final Map<String, String> sessionToRoom = new ConcurrentHashMap<>();

    public Room createRoom() {
        String id = generateRoomId();
        Room room = new Room(id);
        rooms.put(id, room);
        return room;
    }

    public Optional<Room> findRoom(String roomId) {
        return Optional.ofNullable(rooms.get(roomId));
    }

    public boolean roomExists(String roomId) {
        return rooms.containsKey(roomId);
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

        Participant removed = room.getParticipants().remove(sessionId);

        // Clean up empty, inactive rooms immediately rather than waiting for the sweep.
        if (room.isEmpty()) {
            rooms.remove(roomId);
        }
        return Optional.ofNullable(removed);
    }

    public Optional<String> roomIdForSession(String sessionId) {
        return Optional.ofNullable(sessionToRoom.get(sessionId));
    }

    /** Periodically evict rooms with no participants that have been idle too long. */
    public void evictStaleRooms(Duration ttl) {
        Instant cutoff = Instant.now().minus(ttl);
        rooms.entrySet().removeIf(entry -> {
            Room room = entry.getValue();
            return room.isEmpty() && room.getLastActivity().isBefore(cutoff);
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
        } while (rooms.containsKey(id));
        return id;
    }

    private String sanitizeName(String name) {
        if (name == null || name.isBlank()) return "Anonymous";
        String trimmed = name.strip();
        return trimmed.length() > 24 ? trimmed.substring(0, 24) : trimmed;
    }

    private static final String[] PALETTE = {
            "#F87171", "#FB923C", "#FBBF24", "#A3E635",
            "#34D399", "#22D3EE", "#60A5FA", "#A78BFA",
            "#F472B6", "#FB7185"
    };
}
