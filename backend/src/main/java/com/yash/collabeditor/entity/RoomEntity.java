package com.yash.collabeditor.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/**
 * The persisted, durable record of a room's content. This is intentionally
 * separate from {@link com.yash.collabeditor.model.Room}, which holds the
 * "hot", in-memory, actively-collaborated-on state for a live session.
 *
 * Why split them: every keystroke updates the in-memory Room (fast, no I/O),
 * while a scheduled job periodically flushes dirty rooms here (see
 * RoomPersistenceService) — the same "hot cache + durable store" pattern
 * used by most real collaborative editors, so a burst of typing doesn't
 * turn into a burst of database writes.
 */
@Entity
@Table(name = "rooms", indexes = {
        @Index(name = "idx_rooms_owner_id", columnList = "owner_id")
})
@Getter
@Setter
@NoArgsConstructor
public class RoomEntity {

    @Id
    @Column(length = 6)
    private String roomId;

    @Column(length = 64)
    private String title = "Untitled Session";

    @Lob
    @Column(columnDefinition = "CLOB")
    private String content = "";

    @Column(length = 32)
    private String language = "javascript";

    /** Null for anonymous/guest-created rooms. */
    @Column(name = "owner_id")
    private UUID ownerId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();
}
