package com.yash.collabeditor.model;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

/**
 * The "hot" in-memory representation of an actively-collaborated-on room.
 * Every keystroke updates this object directly (no I/O) — a separate
 * scheduled job (RoomPersistenceService) periodically flushes rooms marked
 * {@code dirty} to the database, similar to how an editor like VS Code
 * autosaves every few seconds rather than on every keystroke.
 */
@Getter
public class Room {
    private final String roomId;
    private volatile String content = "";
    private volatile String language = "javascript";
    @Setter
    private volatile String title = "Untitled Session";
    @Setter
    private volatile UUID ownerId;

    private final AtomicLong revision = new AtomicLong(0);
    private final Map<String, Participant> participants = new ConcurrentHashMap<>();
    private volatile Instant lastActivity = Instant.now();

    /** Set true whenever content/language/title changes; cleared once persisted. */
    private final AtomicBoolean dirty = new AtomicBoolean(false);

    public Room(String roomId) {
        this.roomId = roomId;
    }

    public synchronized long applyEdit(String newContent) {
        this.content = newContent;
        this.lastActivity = Instant.now();
        this.dirty.set(true);
        return revision.incrementAndGet();
    }

    public void setLanguage(String language) {
        this.language = language;
        this.lastActivity = Instant.now();
        this.dirty.set(true);
    }

    public void touch() {
        this.lastActivity = Instant.now();
    }

    /** Used when hydrating an in-memory Room from a persisted DB record — not a live edit. */
    public synchronized void restoreFrom(String content, String language, String title) {
        this.content = content;
        this.language = language;
        this.title = title;
        this.dirty.set(false);
    }

    public boolean isEmpty() {
        return participants.isEmpty();
    }

    public boolean isDirty() {
        return dirty.get();
    }

    /** Called by the persistence service right after a successful DB write. */
    public void markClean() {
        dirty.set(false);
    }
}
