package com.yash.collabeditor.model;

import lombok.Getter;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * In-memory representation of a single collaborative editing session.
 *
 * This is intentionally simple for an MVP: the room holds the current
 * full document text plus a monotonically increasing revision number.
 * Clients send edits with the revision they last saw; if it's stale,
 * the server still applies it (last-write-wins) but bumps the revision
 * so every client reconciles to the same state on the next broadcast.
 *
 * This is NOT a CRDT/OT implementation — for many simultaneous editors
 * typing in the exact same region at the same millisecond, last-write-wins
 * can drop keystrokes. Documented as a known limitation; see README for
 * the upgrade path (Yjs / OT) if this becomes a real multi-user product.
 */
@Getter
public class Room {
    private final String roomId;
    private volatile String content = "";
    private volatile String language = "javascript";
    private final AtomicLong revision = new AtomicLong(0);
    private final Map<String, Participant> participants = new ConcurrentHashMap<>();
    private volatile Instant lastActivity = Instant.now();

    public Room(String roomId) {
        this.roomId = roomId;
    }

    public synchronized long applyEdit(String newContent) {
        this.content = newContent;
        this.lastActivity = Instant.now();
        return revision.incrementAndGet();
    }

    public void setLanguage(String language) {
        this.language = language;
        this.lastActivity = Instant.now();
    }

    public void touch() {
        this.lastActivity = Instant.now();
    }

    public boolean isEmpty() {
        return participants.isEmpty();
    }
}
